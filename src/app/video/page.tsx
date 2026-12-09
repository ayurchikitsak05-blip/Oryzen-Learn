"use client";

import React, { useEffect, useRef, useState } from "react";
import VideoPlayer from "@/components/video/VideoPlayer";
import ParallelNotes from "@/components/video/ParallelNotes";
import { LectureNotesCard } from "@/components/video/LectureNotesCard";
import StudySidePanel from "@/components/study/StudySidePanel";
import StudioFrame from "@/components/studio/StudioFrame";
import {
  calculatePrakritiProfile,
  type Dosha,
} from "@/lib/prakriti/config";
import {
  createStudentLecture,
  DEFAULT_VIDEO_LECTURES,
  extractYouTubeVideoId,
  formatTimestampBadge,
  type VideoLectureRecord,
} from "@/lib/video/sync-engine";
import {
  applyOneTapNoteModification,
  recordCognitiveTelemetryEvent,
  type NoteModificationAction,
} from "@/lib/ai/adaptive-memory";
import { notebookSaveMessage, saveToNotebook } from "@/lib/notes/save-to-notebook";
import type { TimestampedLectureNote } from "@/lib/video/sync-engine";
import LectureTopics from "@/components/video/LectureTopics";
import {
  isTopicsOnly,
  markTopic,
  removeTopic,
  topicsAsOutline,
  topicsFromChapters,
} from "@/lib/video/lecture-topics";
import type { LectureChapter } from "@/lib/video/youtube-chapters";
import { loadVideoCaptionNotes, writeVideoCaptionNotes } from "@/lib/video/caption-notes-store";
import { fetchSignedInUser } from "@/lib/supabase/session";

export default function ParallelVideoStudioPage() {
  const [activeDosha, setActiveDosha] = useState<Dosha>("Vata");
  // Students start with their own lectures only. The built-in sample (a stand-in video with
  // example notes) is for demo visitors; real students saw it as a wrong, unrelated video
  // (tester report, 9 Dec 2026).
  const [lectures, setLectures] = useState<VideoLectureRecord[]>([]);
  const [activeLectureId, setActiveLectureId] = useState<string>("");
  const [currentTimeSeconds, setCurrentTimeSeconds] = useState<number>(0);
  const [telemetryToast, setTelemetryToast] = useState<string | null>(null);
  const ownerIdRef = useRef<string | null>(null);
  // Where each lecture's topics came from (lecture id → text shown under the title).
  const [topicSource, setTopicSource] = useState<Record<string, string>>({});

  const persistTopics = async (lecture: VideoLectureRecord, title: string, notes: TimestampedLectureNote[]) => {
    if (!lecture.youtubeVideoId) return false;
    const ownerId = ownerIdRef.current ?? (await fetchSignedInUser())?.userId ?? null;
    if (!ownerId) return false;
    ownerIdRef.current = ownerId;
    return writeVideoCaptionNotes(ownerId, {
      videoId: lecture.youtubeVideoId,
      url: lecture.youtubeUrl ?? `https://www.youtube.com/watch?v=${lecture.youtubeVideoId}`,
      title,
      notes,
    });
  };

  /** The video's own chapter list, read free (no AI). */
  const loadChapters = (lecture: VideoLectureRecord) => {
    const videoId = lecture.youtubeVideoId;
    if (!videoId) return;
    void fetch(`/api/video/chapters?v=${encodeURIComponent(videoId)}`)
      .then((response) => response.json() as Promise<{ ok?: boolean; chapters?: LectureChapter[]; title?: string | null; source?: string }>)
      .then(async (payload) => {
        const title = payload.title?.trim() || lecture.title;
        if (!payload.ok || !payload.chapters?.length) {
          setLectures((prev) => prev.map((row) => (row.id === lecture.id ? { ...row, title } : row)));
          setTopicSource((prev) => ({ ...prev, [lecture.id]: "No chapter list on this video. Mark topics as you watch." }));
          return;
        }
        const notes = topicsFromChapters(lecture.id, payload.chapters);
        let merged: TimestampedLectureNote[] = notes;
        setLectures((prev) =>
          prev.map((row) => {
            if (row.id !== lecture.id) return row;
            // Keep topics the student already marked.
            merged = [...notes, ...row.notes.filter((note) => note.id.startsWith("mine-"))].sort(
              (a, b) => a.startSeconds - b.startSeconds
            );
            return { ...row, title, notes: merged };
          })
        );
        setTopicSource((prev) => ({
          ...prev,
          [lecture.id]: `${payload.chapters!.length} topics from the video's own chapter list. Free.`,
        }));
        await persistTopics({ ...lecture, title }, title, merged);
      })
      .catch(() => {
        setTopicSource((prev) => ({ ...prev, [lecture.id]: "Couldn't read this video's chapters just now. You can still mark topics." }));
      });
  };

  const updateTopics = (change: (notes: TimestampedLectureNote[]) => TimestampedLectureNote[] | null) => {
    const lecture = activeLecture;
    if (!lecture) return;
    const next = change(lecture.notes);
    if (!next) return;
    setLectures((prev) => prev.map((row) => (row.id === lecture.id ? { ...row, notes: next } : row)));
    void persistTopics(lecture, lecture.title, next).then((saved) => {
      if (!saved && lecture.youtubeVideoId) setTelemetryToast("Topics are on this screen. Sign in to keep them.");
    });
  };

  const handleSaveOutline = async () => {
    if (!activeLecture) return;
    const result = await saveToNotebook({
      subjectTitle: "Lectures",
      title: `${activeLecture.title} · topics`,
      noteBody: topicsAsOutline(activeLecture.notes),
    });
    setTelemetryToast(notebookSaveMessage(result));
  };

  // A shared link (/video?v=VIDEO_ID) opens that lecture, ready to add its notes free.
  useEffect(() => {
    let sharedId: string | null = null;
    try {
      sharedId = extractYouTubeVideoId(new URLSearchParams(window.location.search).get("v") ?? "");
    } catch {
      sharedId = null;
    }
    if (!sharedId) return;
    const lecture = createStudentLecture({
      sourceType: "youtube",
      youtubeVideoId: sharedId,
      youtubeUrl: `https://www.youtube.com/watch?v=${sharedId}`,
      title: "Shared lecture",
    });
    setLectures((prev) => (prev.some((row) => row.id === lecture.id) ? prev : [...prev, lecture]));
    setActiveLectureId(lecture.id);
    setCurrentTimeSeconds(0);
    loadChapters(lecture);
    // Runs once for the link the page opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    void fetchSignedInUser().then(async (user) => {
      if (!active) return;
      if (!user?.userId || user.demo) {
        setLectures((prev) => [...DEFAULT_VIDEO_LECTURES.filter((sample) => !prev.some((row) => row.id === sample.id)), ...prev]);
        return;
      }
      ownerIdRef.current = user.userId;
      const saved = await loadVideoCaptionNotes(user.userId);
      if (!active || saved.length === 0) return;
      const restored: VideoLectureRecord[] = saved.map((item) => ({
        ...createStudentLecture({
          sourceType: "youtube" as const,
          youtubeVideoId: item.videoId,
          youtubeUrl: item.url,
          title: item.title,
        }),
        notes: item.notes,
      }));
      setLectures((prev) => {
        const known = new Set(prev.map((row) => row.youtubeVideoId));
        const fresh = restored.filter((lecture) => !known.has(lecture.youtubeVideoId));
        return fresh.length > 0 ? [...prev, ...fresh] : prev;
      });
      // Open the most recent saved lecture unless the student already picked or added one.
      const latest = restored[restored.length - 1];
      setActiveLectureId((current) => current || latest.id);
      // Lectures saved before titles worked are named "Your lecture": look the real name up once.
      // This also keeps the student's own marked topics (loadChapters merges them).
      window.setTimeout(() => {
        restored.filter((lecture) => lecture.title === "Your lecture").forEach((lecture) => loadChapters(lecture));
      }, 0);
    });
    return () => {
      active = false;
    };
  }, []);

  const profile = calculatePrakritiProfile(
    activeDosha === "Vata"
      ? { Vata: 70, Pitta: 20, Kapha: 10 }
      : activeDosha === "Pitta"
        ? { Vata: 15, Pitta: 70, Kapha: 15 }
        : { Vata: 10, Pitta: 20, Kapha: 70 },
    activeDosha === "Vata"
      ? { Vata: 70, Pitta: 20, Kapha: 10 }
      : activeDosha === "Pitta"
        ? { Vata: 15, Pitta: 70, Kapha: 15 }
        : { Vata: 10, Pitta: 20, Kapha: 70 }
  );
  const theme = profile.activeConfiguration.theme;

  const activeLecture: VideoLectureRecord | null =
    lectures.find((l) => l.id === activeLectureId) ?? lectures[0] ?? null;
  const isSample = Boolean(activeLecture && DEFAULT_VIDEO_LECTURES.some((sample) => sample.id === activeLecture.id));

  const handleModifyNote = async (
    noteId: string,
    action: NoteModificationAction
  ) => {
    if (!activeLecture) return;
    let targetBadge = "[00:00]";
    setLectures((prev) =>
      prev.map((lec) => {
        if (lec.id !== activeLecture.id) return lec;
        return {
          ...lec,
          notes: lec.notes.map((n) => {
            if (n.id !== noteId) return n;
            targetBadge = n.timestampBadge;
            const modifiedMarkdown = applyOneTapNoteModification({
              originalText: n.studyNoteMarkdown,
              action,
              citationBadge: n.timestampBadge,
              prakritiDosha: activeDosha,
            });
            return {
              ...n,
              studyNoteMarkdown: modifiedMarkdown,
              modificationHistory: [...n.modificationHistory, action],
            };
          }),
        };
      })
    );

    const updatedDna = await recordCognitiveTelemetryEvent({
      userId: "local-student-scholar",
      eventType: action,
      prakritiDosha: activeDosha,
      contextLabel: targetBadge,
    });
    setTelemetryToast(
      `Note updated at ${targetBadge} • Memory refreshed (${updatedDna.word_count} words).`
    );

    fetch("/api/ai/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventType: action,
        prakritiDosha: activeDosha,
        contextLabel: targetBadge,
      }),
    }).catch(() => {});
  };

  const handleLectureNotes = async (
    lecture: VideoLectureRecord,
    title: string,
    notes: TimestampedLectureNote[]
  ) => {
    setLectures((prev) => prev.map((row) => (row.id === lecture.id ? { ...row, title, notes } : row)));
    const ownerId = ownerIdRef.current ?? (await fetchSignedInUser())?.userId ?? null;
    if (!ownerId || !lecture.youtubeVideoId) return;
    ownerIdRef.current = ownerId;
    await writeVideoCaptionNotes(ownerId, {
      videoId: lecture.youtubeVideoId,
      url: lecture.youtubeUrl ?? `https://www.youtube.com/watch?v=${lecture.youtubeVideoId}`,
      title,
      notes,
    });
  };

  const handleSaveNote = async (note: TimestampedLectureNote) => {
    if (!activeLecture) return;
    const result = await saveToNotebook({
      subjectTitle: activeLecture.title,
      title: `${activeLecture.title} · ${note.timestampBadge}`,
      noteBody: [
        note.heading,
        "",
        note.timestampBadge,
        note.speakerTranscript ? `Spoken: ${note.speakerTranscript}` : "",
        "",
        note.studyNoteMarkdown,
        note.highYieldKeyPoint,
      ]
        .filter(Boolean)
        .join("\n"),
    });
    setTelemetryToast(notebookSaveMessage(result));
  };

  const handleRewindFriction = async (fromSec: number, toSec: number) => {
    const badge = formatTimestampBadge(toSec);
    await recordCognitiveTelemetryEvent({
      userId: "local-student-scholar",
      eventType: "video_rewind_friction",
      prakritiDosha: activeDosha,
      contextLabel: badge,
    });
    setTelemetryToast(
      `Rewound ${formatTimestampBadge(fromSec)} → ${badge}. Pacing adjusted.`
    );
  };

  return (
    <StudioFrame
      title="Learn from Videos"
      eyebrow="Video notes"
      activeDosha={activeDosha}
      onChangeDosha={setActiveDosha}
    >
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0 space-y-8">
        {activeLecture ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Lecture</span>
            <select
              aria-label="Lecture"
              value={activeLecture.id}
              onChange={(event) => {
                setActiveLectureId(event.target.value);
                setCurrentTimeSeconds(0);
              }}
              className="field-input w-full cursor-pointer text-sm"
            >
              {lectures.map((lecture) => (
                <option key={lecture.id} value={lecture.id}>
                  {lecture.title}
                </option>
              ))}
            </select>
          </label>
          {isSample ? (
            <p className="px-2 text-xs text-muted">
              <span className="mr-2 rounded-full bg-beige-2 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-accent">
                Demo
              </span>
              Sample notes. The video is a stand-in.
            </p>
          ) : null}
        </div>
        ) : (
          <div className="surface-card space-y-2 p-5" data-testid="video-start">
            <h2 className="font-display text-xl text-heading">Add your first lecture</h2>
            <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted">
              <li>On YouTube, open the lecture and tap Share, then Copy link.</li>
              <li>Paste the link in the box below and tap Load.</li>
              <li>Topics come from the video&apos;s own chapter list, free. You can also mark your own as you watch.</li>
            </ol>
            <p className="text-xs text-muted">Your lectures are saved to your account and listed here next time.</p>
          </div>
        )}

        {activeLecture &&
        activeLecture.sourceType === "youtube" &&
        activeLecture.youtubeVideoId &&
        activeLecture.id.startsWith("lec-student-") ? (
          <LectureNotesCard
            key={activeLecture.youtubeVideoId}
            videoId={activeLecture.youtubeVideoId}
            onNotes={(title, notes) => void handleLectureNotes(activeLecture, title, notes)}
          />
        ) : null}

        {telemetryToast && (
          <p className="text-center text-xs text-muted">{telemetryToast}</p>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <VideoPlayer
            youtubeUrlOrId={activeLecture?.youtubeUrl ?? null}
            currentTimeSeconds={currentTimeSeconds}
            durationSeconds={activeLecture?.durationSeconds ?? 0}
            onDurationKnown={(seconds) => {
              const id = activeLecture?.id;
              if (!id) return;
              setLectures((prev) =>
                prev.map((row) => (row.id === id && row.durationSeconds !== seconds ? { ...row, durationSeconds: seconds } : row))
              );
            }}
            onTimeUpdate={setCurrentTimeSeconds}
            onRewindFriction={handleRewindFriction}
            onChangeYouTubeUrl={(url, videoId) => {
              const lecture = createStudentLecture({
                sourceType: "youtube",
                youtubeVideoId: videoId,
                youtubeUrl: url,
                title: "Your lecture",
              });
              setLectures((prev) =>
                prev.some((row) => row.id === lecture.id) ? prev : [...prev, lecture]
              );
              setActiveLectureId(lecture.id);
              setCurrentTimeSeconds(0);
              // Topics from the video's own chapter list (free; no AI).
              loadChapters(lecture);
            }}
            onLocalFileSelected={(fileName) => {
              const lecture = createStudentLecture({
                sourceType: "local_mp4",
                localFileName: fileName,
                title: fileName,
              });
              setLectures((prev) => [
                ...prev.filter((row) => row.id !== lecture.id),
                lecture,
              ]);
              setActiveLectureId(lecture.id);
            }}
            theme={theme}
          />
          {!activeLecture ? null : activeLecture.id.startsWith("lec-student-") && isTopicsOnly(activeLecture.notes) ? (
            <LectureTopics
              lectureTitle={activeLecture.title}
              topics={activeLecture.notes}
              currentTimeSeconds={currentTimeSeconds}
              sourceText={topicSource[activeLecture.id] ?? null}
              onSeek={(sec, badge) => {
                setCurrentTimeSeconds(sec);
                setTelemetryToast(`Jumped to ${badge}.`);
              }}
              onMark={(heading, seconds) =>
                updateTopics((notes) =>
                  markTopic(notes, { lectureId: activeLecture.id, seconds, heading })
                )
              }
              onRemove={(id) => updateTopics((notes) => removeTopic(notes, id))}
              onSaveOutline={() => void handleSaveOutline()}
            />
          ) : (
          <ParallelNotes
            lectureTitle={activeLecture.title}
            notes={activeLecture.notes}
            currentTimeSeconds={currentTimeSeconds}
            onSeekToTimestamp={(sec, badge) => {
              setCurrentTimeSeconds(sec);
              setTelemetryToast(`Jumped to ${badge}.`);
            }}
            onModifyNote={handleModifyNote}
            onSaveNote={(note) => void handleSaveNote(note)}
            emptyMessage={null}
            theme={theme}
          />
          )}
        </div>
      </div>
        <StudySidePanel dosha={activeDosha} />
      </div>
    </StudioFrame>
  );
}

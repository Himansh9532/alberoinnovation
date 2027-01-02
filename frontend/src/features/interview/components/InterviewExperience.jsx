import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Clock3, FileText, LoaderCircle, SkipForward, Target, Volume2, X } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getInterviewerAvatar, interviewerAvatars } from "../data/interview-avatars";
import { academicPaths } from "../../../data/academic-paths";
import { getCurrentUserEmail } from "../../../data/dashboardActivity";
import UpgradeModal from "../../../components/shared/UpgradeModal.jsx";
import ConfirmDialog from "../../practice/ConfirmDialog.jsx";
import { SuggestedRoles, usePracticeStart } from "../../practice/SuggestedRoles.jsx";
import { savePracticeSetup } from "../../practice/services/practice-setup.js";
import { ResumeInUse, usePageResume } from "../../resume/components/ResumeInUse.jsx";
import { useResumeStore } from "../../resume/hooks/useResumeStore.js";
import { findResumeName, studyPathForRole } from "../../resume/services/career-match.js";
import { readJobDraft } from "../../resume/services/resume-store.js";
import InterviewResultDetails from "./InterviewResultDetails.jsx";
import { postPractice } from "../../practice/services/practice-api.js";
import {
  INTERVIEW_DURATIONS,
  INTERVIEW_RECORDS_KEY,
  INTERVIEW_RESULTS_KEY,
  INTERVIEW_ROUNDS,
  INTERVIEW_SESSION_KEY,
  appendTranscript,
  buildEvaluationAnswers,
  clearSession,
  countOwnedAnswers,
  getQuestionCountForDuration,
  getResumeTextIssue,
  getRoundLabel,
  loadSession,
  saveResult,
  saveSession,
} from "../../practice/services/practice-records.js";
import "../../practice/practice.css";
import "../interview.css";

const VirtualInterviewer = lazy(() => import("./VirtualInterviewer"));
const InterviewCallStage = lazy(() => import("./InterviewCallStage"));

const AUDIO_DATABASE = "skillai-interview-audio";
const MAX_RESUME_CHARS = 12000;
const MIN_JOB_CHARS = 40;

const safeSessionStorage = () => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

const safeLocalStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

function getVoiceGender(voice) {
  const declaredGender = voice.gender?.toLowerCase();
  if (declaredGender === "female" || declaredGender === "male") return declaredGender;

  const identity = `${voice.name} ${voice.voiceURI}`.toLowerCase();
  if (/\b(female|woman|zira|heera|neerja|priya|raveena|aditi|samantha|susan|ava|aria)\b/.test(identity)) return "female";
  if (/\b(male|man|ravi|prabhat|david|mark|guy|daniel|james|hemant|madhur)\b/.test(identity)) return "male";
  return "";
}

function selectInterviewerVoice(voices, gender) {
  const rankedVoices = voices
    .map((voice) => {
      const name = `${voice.name} ${voice.voiceURI}`.toLowerCase();
      const language = voice.lang.toLowerCase();
      const languageScore = language === "en-in" ? 4 : language.startsWith("en-in") ? 3 : language.startsWith("en") ? 2 : 0;
      const qualityScore = /\b(neural|natural|online|premium)\b/.test(name) ? 3 : 0;
      const genderScore = getVoiceGender(voice) === gender ? 2 : getVoiceGender(voice) ? 0 : 1;
      return { voice, score: languageScore + qualityScore + genderScore };
    })
    .filter(({ voice }) => voice.lang.toLowerCase().startsWith("en"))
    .sort((first, second) => second.score - first.score);

  return rankedVoices[0]?.voice || null;
}

function openAudioDatabase() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(AUDIO_DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("recordings", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open local audio storage."));
  });
}

async function saveAudioRecording(id, blob) {
  const database = await openAudioDatabase();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction("recordings", "readwrite");
    transaction.objectStore("recordings").put({ id, blob });
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Could not save the audio recording."));
    transaction.onabort = () => reject(transaction.error || new Error("Audio saving was interrupted."));
  });
  database.close();
}

async function loadAudioRecording(id) {
  const database = await openAudioDatabase();
  const blob = await new Promise((resolve, reject) => {
    const request = database.transaction("recordings", "readonly").objectStore("recordings").get(id);
    request.onsuccess = () => resolve(request.result?.blob || null);
    request.onerror = () => reject(request.error || new Error("Could not load this recording."));
  });
  database.close();
  return blob;
}

function readSavedRecords() {
  try {
    const records = JSON.parse(window.localStorage.getItem(INTERVIEW_RECORDS_KEY) || "[]");
    return Array.isArray(records) ? records : [];
  } catch {
    return [];
  }
}

const formatTime = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

function Notice({ notice, role = "alert" }) {
  if (!notice) return null;
  return (
    <p className="practice-notice" role={role}>
      {notice.message}
      {notice.code === "AUTH_REQUIRED" && <> <Link to="/login">Sign in</Link></>}
    </p>
  );
}

export default function InterviewExperiencePage({ user }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const ownerEmail = getCurrentUserEmail();
  const [stage, setStage] = useState("setup");
  const store = useResumeStore(user);
  const pageResume = usePageResume(store);
  const resumeText = pageResume.resume?.text || "";
  // The job being prepared for in "Prepare for a Job", when the interview was opened from there.
  const [job, setJob] = useState(() => {
    const description = searchParams.get("job") ? readJobDraft(safeSessionStorage(), store.keys) : "";
    return description.trim().length >= MIN_JOB_CHARS ? { title: store.target.targetRole.trim(), company: store.target.company.trim(), description: description.trim() } : null;
  });
  const { last, matches, start } = usePracticeStart(user, resumeText, job ? `${job.title}\n${job.description}` : "");
  // Until the candidate picks something, the field follows the link, the last choice or the resume.
  const [chosenPath, setChosenPath] = useState(null);
  const { branch, course, domain } = chosenPath || start;
  const [roundType, setRoundType] = useState(last.roundType || "technical");
  const [interviewerId, setInterviewerId] = useState(() => (getInterviewerAvatar(last.interviewerId) || interviewerAvatars[0]).id);
  const [typedName, setCandidateName] = useState(last.candidateName || null);
  const candidateName = typedName ?? (findResumeName(resumeText) || user?.name || "");
  const [personalOpen, setPersonalOpen] = useState(false);
  const [jobTitle, setJobTitle] = useState("");
  const [resumeConsent, setResumeConsent] = useState(false);
  const [duration, setDuration] = useState(INTERVIEW_DURATIONS.includes(last.duration) ? last.duration : 10);
  const [questions, setQuestions] = useState([]);
  const [sessionToken, setSessionToken] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [secondsLeft, setSecondsLeft] = useState(10 * 60);
  const [answer, setAnswer] = useState("");
  const [endedReason, setEndedReason] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [currentAudioSaved, setCurrentAudioSaved] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechMouthLevel, setSpeechMouthLevel] = useState(0);
  const [notice, setNotice] = useState(null);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [savedRecords, setSavedRecords] = useState([]);
  const [audioUrl, setAudioUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [resumable, setResumable] = useState(null);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const recognitionRef = useRef(null);
  const audioChunksRef = useRef([]);
  const answerRef = useRef("");
  const sessionIdRef = useRef("");
  const evaluatingRef = useRef(false);
  const abortRef = useRef(null);
  const finishOnTimeoutRef = useRef(null);
  const recordingStopResolverRef = useRef(null);

  const setAnswerText = (value) => {
    answerRef.current = value;
    setAnswer(value);
  };

  const restoreSession = useCallback((session) => {
    sessionIdRef.current = session.sessionId;
    setChosenPath({ branch: session.branch, course: "", domain: session.domain });
    setJobTitle(session.jobTitle || "");
    setRoundType(session.roundType || "technical");
    setDuration(session.duration);
    setCandidateName(session.candidateName || "");
    setInterviewerId(session.interviewerId || interviewerAvatars[0].id);
    setQuestions(session.questions);
    setSessionToken(session.sessionToken);
    setAnswers(Array.isArray(session.answers) && session.answers.length === session.questions.length ? session.answers : Array(session.questions.length).fill(null));
    setQuestionIndex(Math.min(Math.max(0, session.questionIndex || 0), session.questions.length - 1));
    setSecondsLeft(Math.max(0, Number(session.secondsLeft) || 0));
    answerRef.current = session.draft || "";
    setAnswer(session.draft || "");
    setEndedReason(session.endedReason || null);
    setEvaluationResult(null);
    setResumable(null);
    if (session.stage === "pending") {
      setNotice({ message: "Your answers are saved. Get your result when you're ready." });
      setStage("complete");
    } else {
      setNotice(null);
      setStage("session");
    }
  }, []);

  useEffect(() => {
    setSavedRecords(readSavedRecords());
    const session = loadSession(safeSessionStorage(), INTERVIEW_SESSION_KEY, ownerEmail);
    if (!session) return;
    if (searchParams.get("resume") === "1") restoreSession(session);
    else setResumable(session);
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pendingEvaluation = stage === "complete" && !evaluationResult && questions.length > 0 && answers.some(Boolean);
  // Keep the paid-for session in this tab so a refresh or accidental navigation can resume it.
  useEffect(() => {
    if (stage !== "session" && stage !== "evaluating" && !pendingEvaluation) return;
    saveSession(safeSessionStorage(), INTERVIEW_SESSION_KEY, {
      ownerEmail,
      sessionId: sessionIdRef.current,
      sessionToken,
      questions,
      questionIndex,
      answers,
      secondsLeft,
      draft: answer,
      branch,
      domain,
      jobTitle,
      roundType,
      duration,
      candidateName,
      interviewerId,
      endedReason,
      stage: stage === "session" ? "session" : "pending",
    });
  }, [stage, pendingEvaluation, ownerEmail, sessionToken, questions, questionIndex, answers, secondsLeft, answer, branch, domain, jobTitle, roundType, duration, candidateName, interviewerId, endedReason]);

  useEffect(() => {
    if (stage !== "session" && stage !== "evaluating") return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [stage]);

  useEffect(() => {
    if (stage !== "session") return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== "session" || secondsLeft !== 0) return;
    finishOnTimeoutRef.current?.();
  }, [secondsLeft, stage]);

  useEffect(() => {
    if (stage !== "session") return undefined;
    const greeting = `Hello ${candidateName.split(/\s+/)[0] || "there"}. Welcome to your ${jobTitle || domain} interview. Take a breath and answer in your own words.`;
    const question = questions[questionIndex];
    if (!("speechSynthesis" in window) || !question) return undefined;

    window.speechSynthesis.cancel();
    const speechText = questionIndex === 0 ? `${greeting} ${question}` : question;
    const utterance = new SpeechSynthesisUtterance(speechText);
    utterance.lang = "en-IN";
    const interviewerGender = getInterviewerAvatar(interviewerId)?.gender || "female";
    const voice = selectInterviewerVoice(window.speechSynthesis.getVoices(), interviewerGender);
    if (voice) utterance.voice = voice;
    utterance.pitch = 1;
    utterance.rate = 0.9;
    utterance.onstart = () => {
      setIsSpeaking(true);
      setSpeechMouthLevel(-1);
    };
    utterance.onboundary = (event) => {
      const spokenWord = speechText.slice(event.charIndex, event.charIndex + (event.charLength || 1)).toLowerCase();
      if (!spokenWord.trim()) return;
      const vowelOpenness = { a: 0.88, e: 0.58, i: 0.3, o: 0.76, u: 0.4 };
      const vowelLevels = [...spokenWord]
        .map((letter) => vowelOpenness[letter])
        .filter((level) => level !== undefined);
      setSpeechMouthLevel(vowelLevels.length
        ? Math.max(0.08, vowelLevels.reduce((sum, level) => sum + level, 0) / vowelLevels.length)
        : 0.08);
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setSpeechMouthLevel(0);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeechMouthLevel(0);
    };
    window.speechSynthesis.speak(utterance);
    return () => window.speechSynthesis.cancel();
  }, [candidateName, domain, interviewerId, jobTitle, questionIndex, questions, stage]);

  useEffect(() => {
    if (!audioUrl) return undefined;
    return () => URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  useEffect(() => () => {
    window.speechSynthesis?.cancel();
    abortRef.current?.abort();
    recognitionRef.current?.stop();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const changeBranch = (selectedBranch) => {
    const path = academicPaths[selectedBranch];
    setChosenPath({ branch: selectedBranch, course: path?.courses[0] || "", domain: path?.domains[0] || "" });
  };

  const discardResumable = () => {
    clearSession(safeSessionStorage(), INTERVIEW_SESSION_KEY);
    setResumable(null);
  };

  const beginInterview = async (event) => {
    event.preventDefault();
    const issue = getResumeTextIssue(resumeText);
    if (issue) {
      setNotice({ message: resumeText ? issue : "Add your resume first, so the questions can be about you." });
      return;
    }
    if (!branch || !domain || !candidateName.trim() || !interviewerId) {
      if (!candidateName.trim()) setPersonalOpen(true);
      setNotice({ message: candidateName.trim() ? "Choose your branch and domain before starting." : "Add your name before starting." });
      return;
    }
    if (!resumeConsent) {
      setNotice({ message: "Please agree to send your resume text to the AI so it can write your questions." });
      return;
    }

    const expectedCount = getQuestionCountForDuration(duration);
    setIsGenerating(true);
    setNotice(null);
    setShowUpgrade(false);
    const controller = new AbortController();
    abortRef.current = controller;
    const response = await postPractice("/api/generate-interview", {
      action: "questions",
      branch,
      domain,
      roundType,
      durationMinutes: duration,
      resumeText: resumeText.trim().slice(0, MAX_RESUME_CHARS),
      ...(job ? { jobTitle: job.title.slice(0, 120), jobDescription: job.description.slice(0, MAX_RESUME_CHARS) } : {}),
    }, { signal: controller.signal, timeoutMs: 40000 });
    abortRef.current = null;
    setIsGenerating(false);

    if (!response.ok) {
      if (response.code === "QUOTA_EXHAUSTED") setShowUpgrade(true);
      else setNotice(response.code === "CANCELLED" ? { message: "Cancelled. You have not been charged." } : response);
      return;
    }
    const { questions: generated, sessionToken: token } = response.data;
    if (!Array.isArray(generated) || generated.length !== expectedCount || typeof token !== "string") {
      setNotice({ message: "The interview questions came back incomplete. Please try again." });
      return;
    }

    savePracticeSetup(safeLocalStorage(), ownerEmail, { branch, course, domain, roundType, interviewerId, duration, candidateName: typedName?.trim() });
    setChosenPath({ branch, course, domain });
    setJobTitle(job ? job.title || "Job-specific" : "");
    sessionIdRef.current = `interview-${Date.now()}`;
    setQuestions(generated);
    setSessionToken(token);
    setAnswers(Array(generated.length).fill(null));
    setQuestionIndex(0);
    setAnswerText("");
    setCurrentAudioSaved(false);
    setEvaluationResult(null);
    setEndedReason(null);
    setResumable(null);
    setSecondsLeft(duration * 60);
    setStage("session");
  };

  const persistAnswer = async (index, text, audioBlob = null) => {
    const answerId = `${sessionIdRef.current}-${index}`;
    let records = readSavedRecords();
    const existing = records.find((item) => item.id === answerId);
    const record = {
      id: answerId,
      sessionId: sessionIdRef.current,
      ownerEmail,
      candidateName: candidateName.trim(),
      branch,
      domain,
      question: questions[index],
      answer: text,
      answeredAt: new Date().toISOString(),
      durationMinutes: duration,
      audioSaved: Boolean(existing?.audioSaved),
    };
    records = [record, ...records.filter((item) => item.id !== answerId)];
    let audioSaved = false;
    if (audioBlob?.size) {
      try {
        await saveAudioRecording(answerId, audioBlob);
        record.audioSaved = true;
        audioSaved = true;
      } catch {
        setNotice({ message: "Your answer text was saved, but this browser couldn't keep the audio recording.", code: "" });
      }
    }
    try {
      window.localStorage.setItem(INTERVIEW_RECORDS_KEY, JSON.stringify(records.slice(0, 100)));
    } catch {
      // Storage full or blocked; the answer is still kept in this session.
    }
    setSavedRecords(records.slice(0, 100));
    return { audioSaved };
  };

  const stopRecording = () => {
    if (recorderRef.current?.state !== "recording") return Promise.resolve();
    setIsSaving(true);
    const stopped = new Promise((resolve) => {
      recordingStopResolverRef.current = resolve;
    });
    recorderRef.current.stop();
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsRecording(false);
    return stopped;
  };

  const startRecording = async () => {
    setNotice(null);
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setNotice({ message: "Audio recording isn't supported in this browser. You can type your answer instead." });
      return;
    }

    const recordingIndex = questionIndex;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setIsSaving(true);
        try {
          const result = await persistAnswer(recordingIndex, answerRef.current.trim(), audioBlob);
          if (result.audioSaved) setCurrentAudioSaved(true);
        } finally {
          setIsSaving(false);
          recordingStopResolverRef.current?.();
          recordingStopResolverRef.current = null;
        }
      };
      recorder.start();
      setIsRecording(true);

      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const typedBefore = answerRef.current;
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-IN";
        recognition.onresult = (event) => {
          const spoken = Array.from(event.results)
            .filter((result) => result.isFinal)
            .map((result) => result[0].transcript.trim())
            .filter(Boolean)
            .join(" ");
          if (spoken) setAnswerText(appendTranscript(typedBefore, spoken));
        };
        recognition.onerror = () => {
          setNotice({ message: "Recording is on, but speech-to-text isn't available right now. Type a short version of your answer so the AI can evaluate it." });
        };
        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          recognitionRef.current = null;
        }
      } else {
        setNotice({ message: "Recording is on. This browser can't turn speech into text, so type a short version of your answer for the AI to evaluate." });
      }
    } catch (error) {
      setNotice({
        message: error?.name === "NotAllowedError" || error?.name === "SecurityError"
          ? "Microphone access is blocked. Allow the microphone from the icon in your browser's address bar, or simply type your answer."
          : "We couldn't start your microphone. You can type your answer instead.",
      });
    }
  };

  const evaluateInterview = async (answersToEvaluate, reason) => {
    if (evaluatingRef.current) return;
    const payloadAnswers = buildEvaluationAnswers(answersToEvaluate);
    if (!payloadAnswers.length) {
      setNotice({ message: "There are no answers to evaluate yet." });
      setStage("complete");
      return;
    }
    evaluatingRef.current = true;
    setAnswers(answersToEvaluate);
    setEndedReason(reason);
    setStage("evaluating");
    setNotice(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const response = await postPractice("/api/generate-interview", {
      action: "evaluate",
      sessionToken,
      answers: payloadAnswers,
    }, { signal: controller.signal, timeoutMs: 45000 });
    abortRef.current = null;
    evaluatingRef.current = false;

    const result = response.data?.result;
    if (!response.ok || !result || !Number.isInteger(result.score) || !Array.isArray(result.answerFeedback)) {
      setNotice(response.code === "CANCELLED"
        ? { message: "Stopped. Your answers are saved. Get your result whenever you're ready." }
        : response.ok ? { message: "The result came back incomplete. Please try again." } : response);
      setStage("complete");
      return;
    }

    const records = readSavedRecords();
    const items = payloadAnswers.map(({ questionIndex: index, answer: text }) => {
      const feedback = result.answerFeedback.find((item) => item.questionIndex === index);
      const audioId = `${sessionIdRef.current}-${index}`;
      return {
        questionIndex: index,
        question: questions[index],
        answer: text,
        skipped: Boolean(answersToEvaluate[index]?.skipped),
        score: Number.isFinite(feedback?.score) ? feedback.score : null,
        feedback: feedback?.feedback || "",
        modelAnswer: feedback?.modelAnswer || "",
        audioSaved: Boolean(records.find((record) => record.id === audioId)?.audioSaved),
        audioId,
      };
    });
    const savedResult = {
      ...result,
      sessionId: sessionIdRef.current,
      ownerEmail,
      branch,
      domain,
      jobTitle,
      roundType,
      durationMinutes: duration,
      totalQuestions: questions.length,
      endedReason: reason,
      evaluatedAt: new Date().toISOString(),
      items,
    };
    try {
      saveResult(window.localStorage, INTERVIEW_RESULTS_KEY, savedResult);
    } catch {
      setNotice({ message: "Your result is ready, but this browser couldn't save it to your history." });
    }
    clearSession(safeSessionStorage(), INTERVIEW_SESSION_KEY);
    setEvaluationResult(savedResult);
    setStage("complete");
  };

  const commitAnswer = async (entry) => {
    setIsSaving(true);
    setConfirm(null);
    await persistAnswer(questionIndex, entry.skipped ? "" : entry.answer);
    const nextAnswers = answers.map((item, index) => (index === questionIndex ? entry : item));
    setAnswers(nextAnswers);
    setIsSaving(false);
    if (questionIndex === questions.length - 1) {
      await evaluateInterview(nextAnswers, null);
      return;
    }
    setQuestionIndex((current) => current + 1);
    setAnswerText("");
    setCurrentAudioSaved(false);
  };

  const saveAndContinue = () => {
    if (isRecording || isSaving) return;
    setNotice(null);
    const text = answer.trim();
    if (!text) {
      setConfirm("empty");
      return;
    }
    void commitAnswer({ answer: text, skipped: false });
  };

  /** Ends the interview now (finish early or timeout) and evaluates the questions reached. */
  const finishNow = async (reason) => {
    setConfirm(null);
    if (evaluatingRef.current) return;
    if (recorderRef.current?.state === "recording") await stopRecording();
    const text = answerRef.current.trim();
    const nextAnswers = answers.map((item, index) => (index === questionIndex && text ? { answer: text, skipped: false } : item));
    if (text) await persistAnswer(questionIndex, text);
    if (!nextAnswers.some(Boolean)) {
      if (reason === "time") {
        setAnswers(nextAnswers);
        setEndedReason("time");
        setNotice({ message: "Time ran out before any answers were saved, so there is nothing to evaluate. Start another practice when you're ready." });
        clearSession(safeSessionStorage(), INTERVIEW_SESSION_KEY);
        setStage("complete");
      } else {
        setNotice({ message: "Answer at least one question to get feedback, or use Exit to leave the interview." });
      }
      return;
    }
    await evaluateInterview(nextAnswers, reason);
  };

  finishOnTimeoutRef.current = () => finishNow("time");

  const playRecording = async (id) => {
    try {
      const blob = await loadAudioRecording(id);
      if (!blob) {
        setNotice({ message: "This audio recording is no longer available on this device." });
        return;
      }
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(URL.createObjectURL(blob));
    } catch {
      setNotice({ message: "The saved recording couldn't be opened." });
    }
  };

  const startAnother = () => {
    setStage("setup");
    setNotice(null);
    setQuestions([]);
    setAnswers([]);
    setSessionToken("");
    setEvaluationResult(null);
    setEndedReason(null);
  };

  if (stage === "setup") {
    const ownedAnswerCount = countOwnedAnswers(savedRecords, ownerEmail);
    const questionCount = getQuestionCountForDuration(duration);
    return (
      <main className="page-shell practice-page">
        <div className="practice-wrap">
          <Link to="/interview" className="practice-back"><ArrowLeft size={16} aria-hidden="true" /> Back to AI Interview</Link>
          {resumable && (
            <div className="practice-resume-banner" role="status">
              <div><strong>You have an unfinished interview</strong><span>{resumable.domain}, {getRoundLabel(resumable.roundType)}, {resumable.answers?.filter(Boolean).length || 0} of {resumable.questions.length} answered</span></div>
              <div className="practice-question-actions">
                <button type="button" className="practice-button practice-button-primary" onClick={() => restoreSession(resumable)}>Resume</button>
                <button type="button" className="practice-button practice-button-ghost" onClick={discardResumable}>Discard</button>
              </div>
            </div>
          )}
          <div className="iv-setup-layout">
            <section className="practice-card crop">
              <h1>{job ? `Practise for ${job.title || "this job"}` : "Set up your interview"}</h1>
              <p className="practice-lead">{job ? `Questions will follow ${job.company ? `${job.company}'s` : "the"} job description and your resume.` : "Check the choices below, then start. We remember them for next time."}</p>

              <form className="practice-form" onSubmit={beginInterview}>
                <ResumeInUse
                  page={pageResume}
                  savedNote="Used across every tool."
                  oneOffNote="For this interview only. Your saved resume hasn't changed."
                  uploadNote={store.cloudEnabled ? "Its text is saved to your account, so you won't be asked again." : "Its text is saved in this browser, so you won't be asked again."}
                />

                {job ? (
                  <div className="iv-job">
                    <Target size={18} aria-hidden="true" />
                    <p><strong>{[job.title, job.company].filter(Boolean).join(", ") || "The job you pasted"}</strong><small>From Prepare for a Job</small></p>
                    <button type="button" className="practice-button practice-button-ghost" onClick={() => setJob(null)}><X size={15} aria-hidden="true" /> Practise without this job</button>
                  </div>
                ) : (
                  <SuggestedRoles matches={matches} selected={{ branch, domain }} onPick={(role) => setChosenPath(studyPathForRole(role, resumeText))} />
                )}
                  <div className="practice-field-row">
                    <label className="practice-field">
                      <span>Branch / stream</span>
                      <select value={branch} onChange={(event) => changeBranch(event.target.value)} required>
                        <option value="">Choose your branch</option>
                        {Object.keys(academicPaths).map((item) => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </label>
                    <label className="practice-field">
                      <span>Interview domain</span>
                      <select value={domain} onChange={(event) => setChosenPath({ branch, course, domain: event.target.value })} disabled={!branch} required>
                        <option value="">Choose a domain</option>
                        {(academicPaths[branch]?.domains || []).map((item) => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </label>
                  </div>

                <fieldset className="practice-fieldset">
                  <legend>Round</legend>
                  <div className="iv-choice-grid">
                    {INTERVIEW_ROUNDS.map((round) => (
                      <label key={round.id} className={`iv-choice${roundType === round.id ? " selected" : ""}`}>
                        <input type="radio" name="interview-round" value={round.id} checked={roundType === round.id} onChange={() => setRoundType(round.id)} />
                        <span><strong>{round.label}</strong><small>{round.description}</small></span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="practice-fieldset">
                  <legend>Length</legend>
                  <div className="iv-duration-options">
                    {INTERVIEW_DURATIONS.map((minutes) => (
                      <button key={minutes} type="button" aria-pressed={duration === minutes} className={duration === minutes ? "selected" : ""} onClick={() => setDuration(minutes)}>
                        {minutes} min
                      </button>
                    ))}
                  </div>
                </fieldset>

                <details className="iv-personal" open={personalOpen} onToggle={(event) => setPersonalOpen(event.currentTarget.open)}>
                  <summary><span><strong>Name and interviewer</strong><small>{candidateName.trim() || "Add your name"}, interviewed by {getInterviewerAvatar(interviewerId)?.name}</small></span></summary>
                  <div className="iv-personal-body">
                    <label className="practice-field">
                      <span>Your name <small>Used to greet you</small></span>
                      <input value={candidateName} onChange={(event) => setCandidateName(event.target.value)} autoComplete="name" />
                    </label>
                    <fieldset className="practice-fieldset">
                      <legend>AI interviewer</legend>
                      <div className="iv-choice-grid iv-interviewer-grid">
                        {interviewerAvatars.map((avatar) => (
                          <label key={avatar.id} className={`iv-choice iv-interviewer-choice${interviewerId === avatar.id ? " selected" : ""}`}>
                            <input type="radio" name="interviewer" value={avatar.id} checked={interviewerId === avatar.id} onChange={() => setInterviewerId(avatar.id)} />
                            <span className="iv-avatar-initials" aria-hidden="true">{avatar.name.split(" ").map((part) => part[0]).join("")}</span>
                            <span><strong>{avatar.name}</strong><small>{avatar.title}</small></span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                </details>

                <label className="practice-check">
                  <input type="checkbox" checked={resumeConsent} onChange={(event) => setResumeConsent(event.target.checked)} required />
                  <span>I agree to send my resume text{job ? ", this job description" : ""} and interview details to the AI to write my questions, and my answers for feedback afterwards.</span>
                </label>
                <Notice notice={notice} />
                <div className="practice-question-actions">
                  <button type="submit" className="practice-button practice-button-primary practice-button-large" disabled={isGenerating}>
                    {isGenerating ? <><LoaderCircle className="practice-spin" size={17} aria-hidden="true" /> Writing your questions…</> : <>Start my interview</>}
                  </button>
                  {isGenerating && <button type="button" className="practice-button practice-button-ghost" onClick={() => abortRef.current?.abort()}>Cancel</button>}
                </div>
              </form>
            </section>

            <aside className="iv-setup-aside">
              {personalOpen && (
                <Suspense fallback={<div className="virtual-interviewer virtual-interviewer-loading" aria-label="Loading AI interviewer" />}>
                  <VirtualInterviewer speaking={false} avatarId={interviewerId} />
                </Suspense>
              )}
              <div className="practice-panel">
                <h2 className="iv-aside-title">What you'll get</h2>
                <ul>
                  <li>{questionCount} questions in {duration} minutes, written from your resume{job ? " and this job" : ""}.</li>
                  <li>Answer by speaking or typing. Skip or finish early any time.</li>
                  <li>A score, feedback and a model answer for every question.</li>
                </ul>
                <p className="practice-hint"><FileText size={14} aria-hidden="true" /> Uses 1 practice credit once your questions are ready. Your result and any retries are included. The server doesn't keep your resume text, and answers are saved in this browser.</p>
              </div>
              {ownedAnswerCount > 0 && <p className="practice-hint"><Check size={14} aria-hidden="true" /> {ownedAnswerCount} answer{ownedAnswerCount === 1 ? "" : "s"} from your past interviews saved on this device</p>}
            </aside>
          </div>
        </div>
        {showUpgrade && <UpgradeModal feature="AI interview practice" onClose={() => setShowUpgrade(false)} />}
      </main>
    );
  }

  if (stage === "evaluating") {
    return (
      <main className="page-shell practice-page">
        <section className="practice-wrap practice-narrow practice-centered" aria-live="polite">
          <LoaderCircle className="practice-spin" size={34} aria-hidden="true" />
          <h1>Preparing your interview result…</h1>
          <p className="practice-lead">The AI is reviewing your answers for clear examples, relevant knowledge, and reasoning. This usually takes under 30 seconds.</p>
          <button type="button" className="practice-button practice-button-ghost" onClick={() => abortRef.current?.abort()}>Stop waiting</button>
        </section>
      </main>
    );
  }

  if (stage === "complete") {
    const canRetry = !evaluationResult && answers.some(Boolean) && Boolean(sessionToken);
    return (
      <main className="page-shell practice-page">
        <div className="practice-wrap">
          <header className="practice-page-header">
            <h1>Well done{candidateName.trim() ? `, ${candidateName.trim().split(/\s+/)[0]}` : ""}.</h1>
            <p className="practice-lead">{domain}, {getRoundLabel(roundType)} round. Saved to your practice history on this device.</p>
          </header>
          {evaluationResult ? (
            <>
              <Notice notice={notice} role="status" />
              <InterviewResultDetails result={evaluationResult} items={evaluationResult.items} onPlayAudio={playRecording} />
            </>
          ) : (
            <section className="practice-panel" aria-live="polite">
              <h2>{canRetry ? "Your answers are saved, but your result isn't ready yet" : "No result for this session"}</h2>
              <p>{notice?.message || "Check your connection and try again."}</p>
              {canRetry && (
                <button type="button" className="practice-button practice-button-primary" onClick={() => evaluateInterview(answers, endedReason)}>Get my result</button>
              )}
              {canRetry && <p className="practice-hint">Retrying is included in your interview credit.</p>}
            </section>
          )}
          {audioUrl && <audio className="iv-audio-player" controls src={audioUrl}>Your browser does not support audio playback.</audio>}
          <div className="practice-question-actions">
            <Link to="/interview" className="practice-button practice-button-secondary">See all my interviews</Link>
            <button type="button" className="practice-button practice-button-primary" onClick={startAnother}>Start another practice</button>
          </div>
        </div>
      </main>
    );
  }

  const progress = questions.length ? ((questionIndex + 1) / questions.length) * 100 : 0;
  const isLast = questionIndex === questions.length - 1;
  const answeredCount = answers.filter(Boolean).length;
  return (
    <main className="page-shell practice-page">
      <div className="practice-wrap iv-session">
        <div className="practice-session-top">
          <button type="button" className="practice-back" onClick={() => setConfirm("exit")}><ArrowLeft size={16} aria-hidden="true" /> Exit interview</button>
          <span className="iv-session-field">{getRoundLabel(roundType)} <span aria-hidden="true">/</span> {domain}</span>
          <div className={`iv-timer${secondsLeft <= 60 ? " urgent" : ""}`} role="timer" aria-label={`${formatTime(secondsLeft)} left`}><Clock3 size={16} aria-hidden="true" /> {formatTime(secondsLeft)} left</div>
        </div>

        <div className="practice-progress-label"><span>Question {questionIndex + 1} of {questions.length}</span><span>{duration}-minute session, {answeredCount} done</span></div>
        <div className="practice-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>

        <div className="iv-live-layout">
          <section className="iv-live-main">
            <div className="iv-question-card">
              <h1>{questions[questionIndex]}</h1>
              <p className="practice-hint"><Volume2 size={14} aria-hidden="true" /> The question is read aloud. Answer in your own words.</p>
            </div>
            <div className="iv-call">
              <Suspense fallback={<div className="interview-call-loading" aria-label="Loading video call" />}>
                <InterviewCallStage
                  speaking={isSpeaking}
                  speechMouthLevel={speechMouthLevel}
                  avatarId={interviewerId}
                  candidateName={candidateName}
                  recording={isRecording}
                  saving={isSaving}
                  onToggleRecording={isRecording ? stopRecording : startRecording}
                />
              </Suspense>
            </div>
            <label className="practice-field iv-answer">
              <span>Your answer <small>{isRecording ? "Recording: your words are added below when speech-to-text is supported" : "Speak with Record, or type your response"}</small></span>
              <textarea value={answer} onChange={(event) => setAnswerText(event.target.value)} placeholder="Your spoken transcript or typed answer appears here…" rows={5} />
            </label>
            <Notice notice={notice} role="status" />
            <div className="practice-question-actions iv-answer-actions">
              <button type="button" className="practice-button practice-button-primary" onClick={saveAndContinue} disabled={isRecording || isSaving}>
                {isSaving ? "Saving…" : isLast ? "Finish interview" : "Save & next"}
              </button>
              <button type="button" className="practice-button practice-button-secondary" onClick={() => commitAnswer({ answer: "", skipped: true })} disabled={isRecording || isSaving}>
                <SkipForward size={15} aria-hidden="true" /> Skip question
              </button>
              {!isLast && (
                <button type="button" className="practice-button practice-button-ghost" onClick={() => setConfirm("finish")} disabled={isSaving}>Finish early</button>
              )}
            </div>
          </section>

          <aside className="iv-session-side">
            <div className="practice-panel">
              <h2>Interview tips</h2>
              <ul>
                {roundType === "technical"
                  ? <><li>Explain your thinking step by step.</li><li>Use an example from a project or lab.</li><li>It's fine to say what you'd look up.</li></>
                  : <><li>Use STAR: Situation, Task, Action, Result.</li><li>Pick a real example from college or an internship.</li><li>End with what you learned.</li></>}
              </ul>
            </div>
            <p className="practice-hint"><Check size={14} aria-hidden="true" /> Progress is saved in this browser tab. If you refresh, you can resume.</p>
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={confirm === "exit"}
        title="Leave this interview?"
        onClose={() => setConfirm(null)}
        actions={[
          { label: "Keep going", tone: "primary", onClick: () => setConfirm(null) },
          { label: "Leave and resume later", onClick: () => navigate("/interview") },
        ]}
      >
        <p>This interview has already used a practice credit. Your answers so far are saved in this browser tab, so you can resume it from the AI Interview page.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === "finish"}
        title="Finish the interview now?"
        onClose={() => setConfirm(null)}
        actions={[
          { label: "Keep going", tone: "primary", onClick: () => setConfirm(null) },
          { label: "Finish and get my result", onClick: () => finishNow("early") },
        ]}
      >
        <p>Only the questions you've reached will be evaluated{answer.trim() ? ", including the answer you're typing now" : ""}. The remaining {questions.length - questionIndex - 1} question{questions.length - questionIndex - 1 === 1 ? "" : "s"} won't be asked.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === "empty"}
        title="Submit without an answer?"
        onClose={() => setConfirm(null)}
        actions={[
          { label: "Go back and answer", tone: "primary", onClick: () => setConfirm(null) },
          { label: "Continue without an answer", onClick: () => commitAnswer({ answer: "", skipped: true }) },
        ]}
      >
        <p>{currentAudioSaved
          ? "We couldn't get a transcript of your recording, so the AI can't evaluate it. Type a short version of your answer, or continue and this question will be marked as skipped."
          : "This question will be marked as skipped. You'll still see a model answer for it in your result."}</p>
      </ConfirmDialog>
    </main>
  );
}

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Mic, MicOff } from "lucide-react";
import VirtualInterviewer from "./VirtualInterviewer";

/** Turns getUserMedia errors into guidance. The camera is optional: it is a self-view only and never recorded. */
function describeCameraError(error) {
  const name = error?.name || "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return "Your camera is blocked for this site. To see yourself, allow the camera from the icon in your browser's address bar, then press Camera. It's optional: the interview works without it, and video is never recorded.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") {
    return "No camera was found. That's fine: your camera is optional and the interview works without it.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Your camera is being used by another app. Close that app and press Camera to try again, or continue without it.";
  }
  if (name === "NotSupportedError") {
    return "This browser can't show a camera preview here. You can continue without it.";
  }
  return "We couldn't start your camera. You can continue without it.";
}

export default function InterviewCallStage({
  avatarId,
  candidateName,
  speaking,
  speechMouthLevel,
  recording,
  saving,
  onToggleRecording,
}) {
  const videoRef = useRef(null);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraNotice, setCameraNotice] = useState("");

  useEffect(() => {
    if (!cameraEnabled) {
      setCameraReady(false);
      return undefined;
    }

    let active = true;
    let stream;
    setCameraNotice("");
    setCameraReady(false);

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
      }
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      if (!active) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraReady(true);
      }
    };

    startCamera().catch((error) => {
      if (!active) return;
      setCameraNotice(describeCameraError(error));
      setCameraEnabled(false);
    });

    return () => {
      active = false;
      stream?.getTracks().forEach((track) => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [cameraEnabled]);

  const toggleCamera = () => {
    setCameraNotice("");
    setCameraEnabled((enabled) => !enabled);
  };

  return (
    <section className="interview-call-room" aria-label="Interview video call">
      <div className="interview-call-participants">
        <div className={`call-participant candidate-participant${cameraEnabled ? " camera-on" : ""}`}>
          {cameraEnabled ? (
            <>
              <video ref={videoRef} className="candidate-camera-feed" autoPlay muted playsInline aria-label="Your live camera preview" />
              {!cameraReady && <span className="candidate-camera-status">Starting camera…</span>}
            </>
          ) : (
            <div className="candidate-camera-off">
              <span className="candidate-camera-avatar">{candidateName.trim().charAt(0).toUpperCase()}</span>
              <span>Camera is off</span>
            </div>
          )}
          <div className="call-participant-name">
            <span>{candidateName} (You)</span>
            {cameraEnabled ? <Camera size={14} aria-hidden="true" /> : <CameraOff size={14} aria-hidden="true" />}
          </div>
        </div>

        <div className="call-participant interviewer-participant">
          <VirtualInterviewer speaking={speaking} speechMouthLevel={speechMouthLevel} avatarId={avatarId} />
        </div>
      </div>

      <div className="interview-call-toolbar" aria-label="Call controls">
        <span className="call-toolbar-status"><span /> Interview in progress</span>
        <div className="call-toolbar-actions">
          <button
            type="button"
            className={`call-control-button${recording ? " active" : ""}`}
            onClick={onToggleRecording}
            disabled={saving}
            aria-label={recording ? "Stop recording answer" : "Start recording answer"}
            title={recording ? "Stop recording answer" : "Record answer"}
          >
            {recording ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
            <span>{recording ? "Stop" : "Record"}</span>
          </button>
          <button
            type="button"
            className={`call-control-button${cameraEnabled ? " active" : ""}`}
            onClick={toggleCamera}
            aria-label={cameraEnabled ? "Turn camera off" : "Turn camera on"}
            title={cameraEnabled ? "Turn camera off" : "Turn camera on"}
          >
            {cameraEnabled ? <Camera size={18} aria-hidden="true" /> : <CameraOff size={18} aria-hidden="true" />}
            <span>{cameraEnabled ? "Camera on" : "Camera"}</span>
          </button>
        </div>
      </div>

      {cameraNotice && <p className="camera-permission-notice" role="status">{cameraNotice}</p>}
    </section>
  );
}

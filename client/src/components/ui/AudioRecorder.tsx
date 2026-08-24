import { useState, useRef, useEffect } from "react";
import { Mic, Square, Play, Trash2, Loader2 } from "lucide-react";
import { Button } from "./button";

interface AudioRecorderProps {
  onRecordingComplete: (blob: Blob | null) => void;
}

export function AudioRecorder({ onRecordingComplete }: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [audioURL, setAudioURL] = useState<string | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      if (audioURL) URL.revokeObjectURL(audioURL);
    };
  }, [audioURL]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(audioBlob);
        setAudioURL(url);
        onRecordingComplete(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Error accessing microphone", err);
      alert("Could not access microphone. Please allow microphone permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const clearRecording = () => {
    if (audioURL) URL.revokeObjectURL(audioURL);
    setAudioURL(null);
    setRecordingTime(0);
    onRecordingComplete(null);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="flex flex-col gap-3 p-4 border-2 border-border rounded-lg shadow-[2px_2px_0px_0px_hsl(var(--border))]">
      <div className="flex justify-between items-center">
        <span className="font-bold text-sm">Voice Sample</span>
        <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
          {formatTime(recordingTime)}
        </span>
      </div>

      {!audioURL ? (
        <div className="flex justify-center py-2">
          {!isRecording ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full gap-2 border-2 border-border hover:bg-primary hover:text-primary-foreground"
              onClick={startRecording}
            >
              <Mic className="w-4 h-4" /> Start Recording
            </Button>
          ) : (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="w-full gap-2 animate-pulse"
              onClick={stopRecording}
            >
              <Square className="w-4 h-4 fill-current" /> Stop
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <audio src={audioURL} controls className="w-full h-10" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-destructive/10"
            onClick={clearRecording}
          >
            <Trash2 className="w-4 h-4 mr-2" /> Re-record
          </Button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Please provide a short voice introduction for verification.
      </p>
    </div>
  );
}

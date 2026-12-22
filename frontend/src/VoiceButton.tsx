import { useEffect, useRef, useState } from "react";

export default function VoiceButton({ onText }: { onText: (words: string) => void }) {
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState("");
  const recorder = useRef<any>(null);
  const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

  useEffect(() => () => recorder.current?.abort(), []);

  function toggle() {
    if (listening) return recorder.current.stop();
    const r = new Recognition();
    r.lang = "en-ZA";
    r.continuous = true;
    r.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim());
      }
    };
    r.onerror = (e: any) => setMessage(`Voice input failed (${e.error}). Check your microphone, or try Chrome.`);
    r.onend = () => setListening(false);
    recorder.current = r;
    setMessage("");
    setListening(true);
    r.start();
  }

  if (!Recognition) return <p>Voice input is not supported in this browser. Try Chrome.</p>;
  return (
    <>
      <button type="button" className="quiet" onClick={toggle}>
        {listening ? "⏹ Stop recording" : "🎤 Record voice note"}
      </button>
      {message && <p className="error">{message}</p>}
    </>
  );
}
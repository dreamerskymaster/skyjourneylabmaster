
import React, { useState, useRef } from 'react';
import { Path } from './FlightVisualizer';

interface VideoGeneratorProps {
  paths: Path[];
  onReset: () => void;
  onResetKey: () => void;
}

export const VideoGenerator: React.FC<VideoGeneratorProps> = ({ paths, onReset }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    // Find the Three.js canvas in the DOM
    const canvas = document.querySelector('canvas');
    if (!canvas) {
      setError("Active 3D scene not found. Please launch the 3D view first.");
      return;
    }

    setIsRecording(true);
    setVideoUrl(null);
    setStatus('Recording your journey in real-time...');
    chunksRef.current = [];

    try {
      // Capture 60fps stream from canvas
      const stream = canvas.captureStream(60);
      const recorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp9',
        videoBitsPerSecond: 5000000 // 5Mbps for high quality
      });

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        setVideoUrl(URL.createObjectURL(blob));
        setIsRecording(false);
        setStatus('Export Complete');
      };

      recorderRef.current = recorder;
      recorder.start();

      // Automatically stop after 10 seconds to match the student narrative
      setTimeout(() => {
        if (recorder.state === "recording") {
          recorder.stop();
        }
      }, 10000);

    } catch (err: any) {
      setError("Your browser does not support canvas recording.");
      setIsRecording(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-12 w-full max-w-5xl animate-in fade-in duration-700">
      <div className="flex flex-col justify-center space-y-8">
        <div className="text-left">
          <button onClick={onReset} className="text-indigo-400 text-xs font-bold uppercase tracking-widest mb-6 hover:underline flex items-center gap-2">
            ← Back to Builder
          </button>
          <h2 className="text-4xl font-black tracking-tight mb-4">Export Your <br/>Journey Clip</h2>
          <p className="text-gray-400 text-sm leading-relaxed max-w-sm">
            Record a 10-second high-fidelity clip of your journey. This uses native browser capture to ensure privacy and instant rendering.
          </p>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-md">
           {!videoUrl && !isRecording ? (
             <div className="space-y-4">
                <p className="text-[10px] text-gray-500 uppercase tracking-tighter mb-4 italic">
                  Note: To record, ensure you have launched the 3D view once to initialize the graphics engine.
                </p>
                <button 
                  onClick={startRecording}
                  className="w-full py-5 bg-indigo-600 hover:bg-indigo-500 rounded-2xl font-bold uppercase tracking-widest text-sm shadow-xl shadow-indigo-600/20"
                >
                  Capture 10s Clip
                </button>
             </div>
           ) : isRecording ? (
             <div className="space-y-4">
               <p className="text-red-400 font-mono text-xs uppercase tracking-widest animate-pulse flex items-center gap-2">
                 <span className="w-2 h-2 bg-red-500 rounded-full"></span> {status}
               </p>
               <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                 <div className="h-full bg-red-500 animate-[progress_10s_linear_forwards]"></div>
               </div>
             </div>
           ) : (
             <div className="flex flex-col gap-3">
               <a href={videoUrl!} download="My_Global_Journey.webm" className="w-full py-5 bg-white text-black text-center rounded-2xl font-bold uppercase tracking-widest text-sm">
                 Save to Computer
               </a>
               <button onClick={() => setVideoUrl(null)} className="text-gray-500 text-xs font-bold uppercase mt-2">Record Again</button>
             </div>
           )}
           {error && <p className="mt-4 text-red-400 text-[10px] font-bold uppercase tracking-widest">{error}</p>}
        </div>
      </div>

      <div className="relative aspect-[9/16] lg:aspect-video bg-black rounded-3xl border border-white/10 overflow-hidden shadow-2xl flex items-center justify-center">
         {videoUrl ? (
           <video src={videoUrl} controls autoPlay loop className="w-full h-full object-cover" />
         ) : (
           <div className="text-center opacity-20">
             <svg className="w-20 h-20 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
             </svg>
             <p className="text-xs font-mono uppercase tracking-widest">{isRecording ? 'Capturing Canvas...' : 'Studio Standby'}</p>
           </div>
         )}
      </div>
      <style>{`
        @keyframes progress { 0% { width: 0%; } 100% { width: 100%; } }
      `}</style>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { useLive } from './hooks/useLive';
import { Visualizer } from './components/Visualizer';
import { Mic, MicOff, Settings, Terminal, X, Zap } from 'lucide-react';

const App: React.FC = () => {
  const { 
    connect, 
    disconnect, 
    isConnected, 
    isStreaming, 
    error, 
    volume, 
    transcripts 
  } = useLive();

  const [showTranscript, setShowTranscript] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll transcript
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcripts, showTranscript]);

  const handleConnect = () => {
    if (isConnected) {
      disconnect();
    } else {
      connect();
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans overflow-hidden relative">
      {/* Background Gradients */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-indigo-900/20 rounded-full blur-[120px]"></div>
        <div className="absolute top-[40%] -right-[10%] w-[40%] h-[40%] bg-purple-900/20 rounded-full blur-[100px]"></div>
      </div>

      {/* Header */}
      <header className="flex justify-between items-center p-6 z-10">
        <div className="flex items-center gap-2">
          <Zap className="w-6 h-6 text-indigo-400 fill-indigo-400" />
          <h1 className="text-xl font-bold tracking-tight text-white">Gemini Live</h1>
        </div>
        <div className="flex items-center gap-4">
            <button 
                onClick={() => setShowTranscript(!showTranscript)}
                className={`p-2 rounded-full transition-colors ${showTranscript ? 'bg-slate-800 text-indigo-400' : 'text-slate-400 hover:bg-slate-800'}`}
                title="Toggle Transcript"
            >
                <Terminal className="w-5 h-5" />
            </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center relative z-10 p-4">
        
        {/* Error Banner */}
        {error && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-red-500/10 border border-red-500/50 text-red-200 px-4 py-2 rounded-lg text-sm flex items-center gap-2">
            <X className="w-4 h-4" />
            {error}
          </div>
        )}

        {/* Visualizer Container */}
        <div className="w-full max-w-md aspect-square flex items-center justify-center relative">
          <Visualizer 
            isConnected={isConnected && isStreaming} 
            inputVolume={volume.input} 
            outputVolume={volume.output} 
          />
          
          {/* Status Label */}
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 text-center">
             {!isConnected ? (
               <span className="text-slate-500 text-sm font-medium">Ready to connect</span>
             ) : isStreaming ? (
                volume.output > 0.01 ? (
                    <span className="text-cyan-400 text-sm font-medium animate-pulse">Gemini is speaking...</span>
                ) : (
                    <span className="text-purple-400 text-sm font-medium">Listening...</span>
                )
             ) : (
                <span className="text-yellow-400 text-sm font-medium">Connecting...</span>
             )}
          </div>
        </div>
      </main>

      {/* Controls */}
      <footer className="p-8 z-20 flex justify-center items-center gap-6">
        <button
          onClick={handleConnect}
          className={`
            relative group flex items-center justify-center gap-3 px-8 py-4 rounded-full font-semibold text-lg transition-all duration-300 shadow-lg
            ${isConnected 
              ? 'bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30' 
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/25 hover:shadow-indigo-500/40'
            }
          `}
        >
          {isConnected ? (
            <>
              <MicOff className="w-5 h-5" />
              <span>End Session</span>
            </>
          ) : (
            <>
              <Mic className="w-5 h-5 group-hover:scale-110 transition-transform" />
              <span>Start Conversation</span>
            </>
          )}
        </button>
      </footer>

      {/* Transcript Drawer / Overlay */}
      <div 
        className={`
          absolute right-0 top-0 h-full w-full md:w-96 bg-slate-900/95 backdrop-blur-md border-l border-slate-800 p-6 transform transition-transform duration-300 z-30 flex flex-col
          ${showTranscript ? 'translate-x-0' : 'translate-x-full'}
        `}
      >
        <div className="flex justify-between items-center mb-6">
            <h2 className="font-semibold text-slate-200">Transcript</h2>
            <button onClick={() => setShowTranscript(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
            </button>
        </div>
        
        <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {transcripts.length === 0 && (
                <p className="text-slate-500 text-sm text-center mt-10">No conversation yet.</p>
            )}
            {transcripts.map((t) => (
                <div key={t.id} className={`flex flex-col ${t.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <span className="text-xs text-slate-500 mb-1 capitalize">{t.role}</span>
                    <div 
                        className={`
                            px-4 py-2 rounded-2xl max-w-[85%] text-sm leading-relaxed
                            ${t.role === 'user' 
                                ? 'bg-indigo-600/20 text-indigo-100 rounded-tr-sm border border-indigo-500/20' 
                                : 'bg-slate-800 text-slate-200 rounded-tl-sm border border-slate-700'
                            }
                        `}
                    >
                        {t.text}
                    </div>
                </div>
            ))}
            <div ref={messagesEndRef} />
        </div>
      </div>
    </div>
  );
};

export default App;
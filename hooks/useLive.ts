import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createBlob, decode, decodeAudioData } from '../utils/audio';
import { StreamState, Transcript } from '../types';

const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';

export function useLive() {
  const [state, setState] = useState<StreamState>({
    isConnected: false,
    isStreaming: false,
    error: null,
  });
  const [transcripts, setTranscripts] = useState<Transcript[]>([]);
  const [volume, setVolume] = useState<{ input: number; output: number }>({ input: 0, output: 0 });

  // Refs for audio contexts and processing
  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourceNodesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Transcription accumulation
  const currentInputTransRef = useRef<string>('');
  const currentOutputTransRef = useRef<string>('');

  const disconnect = useCallback(async () => {
    // Close audio contexts
    if (inputContextRef.current) {
      await inputContextRef.current.close();
      inputContextRef.current = null;
    }
    if (outputContextRef.current) {
      await outputContextRef.current.close();
      outputContextRef.current = null;
    }

    // Stop media stream tracks
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach(track => track.stop());
      audioStreamRef.current = null;
    }

    // Stop any playing audio
    sourceNodesRef.current.forEach(node => {
      try { node.stop(); } catch (e) { /* ignore */ }
    });
    sourceNodesRef.current.clear();
    nextStartTimeRef.current = 0;

    setState(prev => ({ ...prev, isConnected: false, isStreaming: false }));
  }, []);

  const connect = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, error: null, isConnected: true }));

      // 1. Initialize Audio Contexts
      inputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      // 2. Get User Media (Mic)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;

      // 3. Initialize Gemini API
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // 4. Setup Connection
      const sessionPromise = ai.live.connect({
        model: MODEL_NAME,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: "You are a helpful, witty, and concise AI assistant. You are talking to the user via voice. Keep your responses relatively short and conversational.",
        },
        callbacks: {
          onopen: () => {
            console.log('Gemini Live Session Opened');
            setState(prev => ({ ...prev, isStreaming: true }));
            
            // Setup Input Processing
            if (!inputContextRef.current || !audioStreamRef.current) return;
            
            const source = inputContextRef.current.createMediaStreamSource(audioStreamRef.current);
            const processor = inputContextRef.current.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = processor;

            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              
              // Simple volume calculation for visualization
              let sum = 0;
              for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
              const rms = Math.sqrt(sum / inputData.length);
              setVolume(v => ({ ...v, input: Math.min(1, rms * 5) })); // Boost for visibility

              const pcmBlob = createBlob(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };

            source.connect(processor);
            processor.connect(inputContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && outputContextRef.current) {
              const ctx = outputContextRef.current;
              // Sync start time
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              const audioBuffer = await decodeAudioData(
                decode(base64Audio),
                ctx,
                24000,
                1
              );

              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              const gainNode = ctx.createGain(); // For volume viz if needed, or just direct
              
              // Connect for playback
              source.connect(gainNode);
              gainNode.connect(ctx.destination);

              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              
              sourceNodesRef.current.add(source);
              source.onended = () => {
                sourceNodesRef.current.delete(source);
              };

              // Viz for output
              // Note: We can't easily get real-time volume from a future-scheduled buffer without an AnalyzerNode 
              // connected to the graph. For simplicity, we'll pulse the viz when we receive chunks.
              setVolume(v => ({ ...v, output: 0.5 + Math.random() * 0.5 }));
              setTimeout(() => setVolume(v => ({ ...v, output: 0 })), audioBuffer.duration * 1000);
            }

            // Handle Interruptions
            if (message.serverContent?.interrupted) {
              console.log('Interrupted');
              sourceNodesRef.current.forEach(node => {
                try { node.stop(); } catch(e) {/* ignore */}
              });
              sourceNodesRef.current.clear();
              nextStartTimeRef.current = 0;
              currentOutputTransRef.current = ''; // Clear stale output text
            }

            // Handle Transcription
            const inputTrans = message.serverContent?.inputTranscription?.text;
            if (inputTrans) {
               currentInputTransRef.current += inputTrans;
            }

            const outputTrans = message.serverContent?.outputTranscription?.text;
            if (outputTrans) {
              currentOutputTransRef.current += outputTrans;
            }

            if (message.serverContent?.turnComplete) {
              const userText = currentInputTransRef.current.trim();
              const modelText = currentOutputTransRef.current.trim();
              
              if (userText) {
                setTranscripts(prev => [...prev, {
                  id: Date.now().toString() + '-user',
                  role: 'user',
                  text: userText,
                  timestamp: Date.now(),
                  isFinal: true
                }]);
              }
              if (modelText) {
                setTranscripts(prev => [...prev, {
                  id: Date.now().toString() + '-model',
                  role: 'model',
                  text: modelText,
                  timestamp: Date.now(),
                  isFinal: true
                }]);
              }

              currentInputTransRef.current = '';
              currentOutputTransRef.current = '';
            }
          },
          onclose: () => {
            console.log('Session Closed');
            disconnect();
          },
          onerror: (err) => {
            console.error('Session Error:', err);
            setState(prev => ({ ...prev, error: 'Connection error occurred.' }));
            disconnect();
          }
        }
      });

    } catch (err) {
      console.error("Connection failed", err);
      setState(prev => ({ ...prev, isConnected: false, error: (err as Error).message }));
    }
  }, [disconnect]);

  return {
    connect,
    disconnect,
    isConnected: state.isConnected,
    isStreaming: state.isStreaming,
    error: state.error,
    volume,
    transcripts
  };
}
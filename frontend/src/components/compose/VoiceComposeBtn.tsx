'use client';

import React, { useState } from 'react';
import { Mic, MicOff, Loader2 } from 'lucide-react';
import { fetchApi } from '../../lib/api';

export interface VoiceComposeBtnProps {
  onGenerated: (data: { subject: string; body: string }) => void;
  detectedVariables?: string[];
}

export const VoiceComposeBtn: React.FC<VoiceComposeBtnProps> = ({
  onGenerated,
  detectedVariables = ['firstName', 'company'],
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recognitionInstance, setRecognitionInstance] = useState<any>(null);

  const startVoiceRecording = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Please use Chrome.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsRecording(true);
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setIsRecording(false);
      setIsProcessing(true);

      try {
        const result = await fetchApi<{ subject: string; body: string }>('/api/ai/voice-compose', {
          method: 'POST',
          body: JSON.stringify({ transcript, detectedVariables }),
        });

        if (result.subject && result.body) {
          onGenerated(result);
        }
      } catch (err: any) {
        alert(`Voice AI error: ${err.message}`);
      } finally {
        setIsProcessing(false);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setIsRecording(false);
      setIsProcessing(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognition.start();
    setRecognitionInstance(recognition);
  };

  const stopVoiceRecording = () => {
    if (recognitionInstance) {
      recognitionInstance.stop();
    }
    setIsRecording(false);
  };

  return (
    <button
      type="button"
      onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
      disabled={isProcessing}
      className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
        isRecording
          ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
          : 'bg-purple-950/60 border-purple-800/80 text-purple-300 hover:bg-purple-900/60'
      }`}
    >
      {isProcessing ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Generating Email...</span>
        </>
      ) : isRecording ? (
        <>
          <MicOff className="h-3.5 w-3.5" />
          <span>Listening... Click to finish</span>
        </>
      ) : (
        <>
          <Mic className="h-3.5 w-3.5 text-purple-400" />
          <span>Speak Cold Pitch</span>
        </>
      )}
    </button>
  );
};


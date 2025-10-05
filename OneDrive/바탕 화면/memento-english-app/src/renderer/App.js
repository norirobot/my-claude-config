import React, { useState } from 'react';
import './App.css';

const { ipcRenderer } = window.require('electron');

function App() {
  const [message, setMessage] = useState('Welcome to Memento English! 📚');
  const [isLoading, setIsLoading] = useState(false);

  const handleTextToSpeech = async () => {
    setIsLoading(true);
    try {
      const result = await ipcRenderer.invoke('text-to-speech', 'Hi');
      setMessage(`Text to Speech: ${result.message}`);
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    }
    setIsLoading(false);
  };

  const handleSpeechToText = async () => {
    setIsLoading(true);
    try {
      const result = await ipcRenderer.invoke('speech-to-text', null);
      setMessage(`Speech to Text: ${result.message}`);
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    }
    setIsLoading(false);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Memento English 📚</h1>
        <p>자유로운 영어 대화로 한국어 의존도 0% 만들기</p>

        <div className="status-message">
          <p>{message}</p>
        </div>

        <div className="button-container">
          <button
            onClick={handleTextToSpeech}
            disabled={isLoading}
            className="voice-button"
          >
            {isLoading ? 'Processing...' : '🎵 Test Voice Output (Hi)'}
          </button>

          <button
            onClick={handleSpeechToText}
            disabled={isLoading}
            className="voice-button"
          >
            {isLoading ? 'Processing...' : '🎤 Test Voice Input'}
          </button>
        </div>

        <div className="info-panel">
          <h3>🎯 Current Phase: 1 (음성 입출력)</h3>
          <h4>📍 Current Step: 1.1 (프로젝트 기본 설정)</h4>
          <p>⚡ 3대 핵심 요소:</p>
          <ul>
            <li>🎤 진짜 사람 목소리 (ElevenLabs/OpenAI)</li>
            <li>⚡ 1초 이내 응답</li>
            <li>🧠 완벽한 장기 기억</li>
          </ul>
        </div>
      </header>
    </div>
  );
}

export default App;
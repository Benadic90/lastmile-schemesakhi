/**
 * Bhashini ULCA Pipeline wrapper.
 * 
 * Exposes three core methods:
 * 1. speechToText (ASR)
 * 2. translateText (NMT)
 * 3. textToSpeech (TTS)
 * 
 * In MOCK_MODE (no API key set), these methods act as identity/stubs.
 */

import { log } from '../lib/logger.js';

export interface BhashiniClient {
  translateText(text: string, sourceLang: string, targetLang: string): Promise<string>;
  speechToText(base64Audio: string, sourceLang: string): Promise<string>;
  textToSpeech(text: string, targetLang: string): Promise<string>;
}

export function createTranslator(env: NodeJS.ProcessEnv = process.env): BhashiniClient {
  const isMock = !env.BHASHINI_API_KEY || env.LLM_MODE === 'mock';
  
  if (isMock) {
    log.info('bhashini client created in mock mode');
    return {
      async translateText(text) {
        return text; // identity
      },
      async speechToText(_audio) {
        return 'mock transcribed text';
      },
      async textToSpeech(_text) {
        return 'base64_mock_audio_data';
      }
    };
  }

  log.info('bhashini client created in live mode');
  
  return {
    async translateText(text, sourceLang, targetLang) {
      log.debug({ sourceLang, targetLang }, 'Translating text');
      // TODO: Replace with actual Bhashini fetch call once keys are provided
      return text; 
    },
    async speechToText(base64Audio, sourceLang) {
      log.debug({ sourceLang }, 'Transcribing audio');
      // TODO: Replace with actual Bhashini fetch call once keys are provided
      return 'transcribed text';
    },
    async textToSpeech(text, targetLang) {
      log.debug({ targetLang }, 'Generating speech');
      // TODO: Replace with actual Bhashini fetch call once keys are provided
      return 'base64_audio_data';
    }
  };
}

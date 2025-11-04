import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenerativeAI } from '@google/generative-ai';

export default function Chatbot() {
	const [messages, setMessages] = useState([
		{ role: 'assistant', content: "Hi! Describe your symptoms and I'll suggest possible causes and next steps. This is not a medical diagnosis." }
	]);
	const [input, setInput] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const [retryDelay, setRetryDelay] = useState(null);
	const listRef = useRef(null);
	const lastRequestTimeRef = useRef(0);
	const countdownIntervalRef = useRef(null);

	const apiKey = process.env.REACT_APP_GEMINI_KEY;

	const scrollToBottom = () => {
		if (listRef.current) {
			listRef.current.scrollTop = listRef.current.scrollHeight;
		}
	};

	// Cleanup interval on unmount
	useEffect(() => {
		return () => {
			if (countdownIntervalRef.current) {
				clearInterval(countdownIntervalRef.current);
			}
		};
	}, []);

	async function sendMessage(e) {
		e.preventDefault();
		setError('');
		setRetryDelay(null);
		
		// Clear any existing countdown interval
		if (countdownIntervalRef.current) {
			clearInterval(countdownIntervalRef.current);
			countdownIntervalRef.current = null;
		}
		
		const text = input.trim();
		if (!text) return;
		if (!apiKey) {
			setError('Missing Gemini API key. Add REACT_APP_GEMINI_KEY to .env.local and restart.');
			return;
		}
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			setError('You appear to be offline. Check your connection and try again.');
			return;
		}

		// Rate limiting: Add a minimum delay between requests (1 second)
		const now = Date.now();
		const timeSinceLastRequest = now - lastRequestTimeRef.current;
		const minDelay = 1000; // 1 second minimum between requests
		
		if (timeSinceLastRequest < minDelay) {
			const remainingDelay = minDelay - timeSinceLastRequest;
			setError(`Please wait ${Math.ceil(remainingDelay / 1000)} second(s) before sending another message.`);
			return;
		}
		
		lastRequestTimeRef.current = now;

		const userMsg = { role: 'user', content: text };
		setMessages((prev) => [...prev, userMsg]);
		setInput('');
		setLoading(true);

		try {
			// Initialize Google Generative AI
			const genAI = new GoogleGenerativeAI(apiKey);
			
			// System instruction for the health assistant
			const systemInstruction = "You are a friendly health assistant. The user will describe symptoms. Reply briefly (3-5 sentences max) with likely common causes and simple next steps (self‑care, when to seek care). Avoid definitive diagnoses or emergencies unless obvious. Always end with: 'This is not a medical diagnosis.'";
			
			// Get the model - try gemini-2.5-flash first, fall back to gemini-pro if needed
			const model = genAI.getGenerativeModel({ 
				model: "gemini-2.5-flash",
				systemInstruction: systemInstruction
			});

			// Build conversation history
			const conversationHistory = [];
			
			// Add conversation history (existing messages, excluding the initial assistant greeting)
			const conversationMessages = messages.slice(1); // Skip initial greeting
			conversationMessages.forEach(msg => {
				if (msg.role === 'assistant') {
					conversationHistory.push({ role: 'model', parts: [{ text: msg.content }] });
				} else if (msg.role === 'user') {
					conversationHistory.push({ role: 'user', parts: [{ text: msg.content }] });
				}
			});
			
			// Add current user message
			conversationHistory.push({ role: 'user', parts: [{ text: text }] });

			// Generate content using the SDK
			const result = await model.generateContent({
				contents: conversationHistory,
			});

			const response = await result.response;
			const botReply = response.text()?.trim() || 'Sorry, I could not generate a response. This is not a medical diagnosis.';
			setMessages((prev) => [...prev, { role: 'assistant', content: botReply }]);
		} catch (err) {
			console.error('Chatbot error:', err);
			
			// Handle errors gracefully by showing a friendly chatbot message instead of crashing
			let friendlyMessage = "I'm sorry, I'm having trouble processing your request right now. ";
			let shouldShowError = false;
			
			const msg = (err?.message || err?.toString() || '').toLowerCase();
			// SDK might wrap errors differently
			const statusCode = err?.status || err?.response?.status || err?.code || null;
			
			// Handle 429 rate limit errors gracefully
			if (statusCode === 429 || msg.includes('rate') || msg.includes('429') || msg.includes('quota')) {
				friendlyMessage += "The service is temporarily busy. Please wait a moment and try again. This is not a medical diagnosis.";
				
				// Show countdown timer
				const delaySeconds = 5;
				setRetryDelay(delaySeconds);
				let remaining = delaySeconds;
				countdownIntervalRef.current = setInterval(() => {
					remaining--;
					if (remaining > 0) {
						setRetryDelay(remaining);
					} else {
						clearInterval(countdownIntervalRef.current);
						countdownIntervalRef.current = null;
						setRetryDelay(null);
					}
				}, 1000);
				
				// Add friendly message to chat instead of error
				setMessages((prev) => [...prev, { role: 'assistant', content: friendlyMessage }]);
			} 
			// Handle network errors gracefully
			else if (msg.includes('offline') || msg.includes('failed to fetch') || msg.includes('network') || msg.includes('timeout') || err.name === 'TypeError') {
				friendlyMessage += "There seems to be a network issue. Please check your internet connection and try again. This is not a medical diagnosis.";
				setMessages((prev) => [...prev, { role: 'assistant', content: friendlyMessage }]);
			}
			// Handle model not found errors
			else if (msg.includes('not found') || msg.includes('not supported') || msg.includes('listmodels')) {
				friendlyMessage += "The AI model is temporarily unavailable. Please try again in a moment. This is not a medical diagnosis.";
				setMessages((prev) => [...prev, { role: 'assistant', content: friendlyMessage }]);
				console.error('Model not found - check API documentation for available models');
			}
			// Handle API key errors (show error message, not friendly chat)
			else if (msg.includes('api key') || msg.includes('invalid') || msg.includes('unauthorized') || msg.includes('401') || msg.includes('403')) {
				setError('Gemini API key rejected. Double‑check REACT_APP_GEMINI_KEY in .env.local and restart the dev server.');
				shouldShowError = true;
			}
			// Handle invalid response format
			else if (msg.includes('invalid response format')) {
				friendlyMessage += "I received an unexpected response. Please try rephrasing your question. This is not a medical diagnosis.";
				setMessages((prev) => [...prev, { role: 'assistant', content: friendlyMessage }]);
			}
			// Handle all other errors gracefully
			else {
				friendlyMessage += "Something went wrong on my end. Please try again in a moment. This is not a medical diagnosis.";
				setMessages((prev) => [...prev, { role: 'assistant', content: friendlyMessage }]);
			}
			
			// Only show error banner for critical errors (API key issues)
			if (!shouldShowError) {
				setError('');
			}
		} finally {
			setLoading(false);
			setTimeout(scrollToBottom, 50);
		}
	}

	return (
		<div className="p-6 max-w-3xl mx-auto">
			<h1 className="text-3xl font-bold mb-6 text-slate-800">Symptom Chatbot</h1>
			<div className="bg-white rounded-lg shadow-md">
				<div ref={listRef} className="max-h-[60vh] overflow-y-auto p-4 space-y-3">
					{messages.map((m, idx) => (
						<div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
							<div className={`${m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-800'} px-4 py-2 rounded-2xl max-w-[80%] whitespace-pre-wrap`}>
								{m.content}
							</div>
						</div>
					))}
				</div>
				{error && (
					<div className={`px-4 pb-2 text-sm ${retryDelay ? 'text-orange-600' : 'text-red-600'}`}>
						{error}
						{retryDelay && (
							<span className="ml-2 text-xs">
								(Retry in {retryDelay}s)
							</span>
						)}
					</div>
				)}
				<form onSubmit={sendMessage} className="border-t border-slate-200 p-3 flex gap-2">
					<input
						type="text"
						value={input}
						onChange={(e) => setInput(e.target.value)}
						placeholder="Describe your symptoms..."
						className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
					/>
					<button
						type="submit"
						disabled={loading}
						className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
					>
						{loading ? 'Sending...' : 'Send'}
					</button>
				</form>
			</div>
			<p className="mt-4 text-xs text-slate-500">Powered by Google Gemini. Do not share sensitive information.</p>
		</div>
	);
}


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
			// SDK might wrap errors differently - check various error properties
			const statusCode = err?.status || err?.response?.status || err?.code || err?.statusCode || null;
			
			// Handle 503 service unavailable / overloaded errors gracefully
			if (statusCode === 503 || msg.includes('overloaded') || msg.includes('503') || msg.includes('service unavailable') || msg.includes('try again later')) {
				friendlyMessage += "The AI service is currently overloaded. Please wait a moment and try again. This is not a medical diagnosis.";
				
				// Show countdown timer
				const delaySeconds = 10; // Longer delay for overloaded service
				setRetryDelay(delaySeconds);
				let remaining = delaySeconds;
				if (countdownIntervalRef.current) {
					clearInterval(countdownIntervalRef.current);
				}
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
			// Handle 429 rate limit errors gracefully
			else if (statusCode === 429 || msg.includes('rate') || msg.includes('429') || msg.includes('quota')) {
				friendlyMessage += "The service is temporarily busy. Please wait a moment and try again. This is not a medical diagnosis.";
				
				// Show countdown timer
				const delaySeconds = 5;
				setRetryDelay(delaySeconds);
				let remaining = delaySeconds;
				if (countdownIntervalRef.current) {
					clearInterval(countdownIntervalRef.current);
				}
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
		<div className="min-h-screen bg-secondary py-8">
			<div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
				{/* Header */}
				<div className="mb-8 text-center">
					<div className="flex items-center justify-center gap-3 mb-4">
						<div className="text-5xl">💬</div>
						<h1 className="text-4xl font-display font-bold text-slate-800">AI Health Assistant</h1>
					</div>
					<p className="text-slate-600 text-lg">Describe your symptoms and get guidance 💚</p>
				</div>

				{/* Chat Window */}
				<div className="card p-0 overflow-hidden">
					{/* Chat Messages */}
					<div ref={listRef} className="max-h-[60vh] overflow-y-auto p-6 space-y-4 bg-secondary/30">
						{messages.map((m, idx) => (
							<div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
								<div className={`${
									m.role === 'user' 
										? 'bg-accent text-white shadow-soft' 
										: 'bg-white text-slate-800 shadow-soft border-2 border-primary-100'
								} px-5 py-3 rounded-2xl max-w-[80%] whitespace-pre-wrap transition-all duration-200 hover:shadow-soft-lg`}>
									{m.role === 'assistant' && (
										<div className="flex items-center gap-2 mb-2">
											<span className="text-lg">🤖</span>
											<span className="text-xs font-semibold text-primary uppercase">AI Assistant</span>
										</div>
									)}
									<p className="text-base leading-relaxed">{m.content}</p>
								</div>
							</div>
						))}
						{loading && (
							<div className="flex justify-start">
								<div className="bg-white text-slate-800 shadow-soft border-2 border-primary-100 px-5 py-3 rounded-2xl">
									<div className="flex items-center gap-2">
										<span className="text-lg">🤖</span>
										<div className="flex gap-1">
											<div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
											<div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
											<div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
										</div>
									</div>
								</div>
							</div>
						)}
					</div>

					{/* Error Message */}
					{error && (
						<div className={`px-6 py-3 border-t-2 border-slate-200 ${
							retryDelay ? 'bg-orange-50 text-orange-700 border-orange-200' : 'bg-red-50 text-red-700 border-red-200'
						}`}>
							<div className="flex items-center gap-2 text-sm font-medium">
								<span>{retryDelay ? '⏳' : '❌'}</span>
								<span>{error}</span>
								{retryDelay && (
									<span className="ml-2 text-xs bg-white px-2 py-1 rounded-lg">
										Retry in {retryDelay}s
									</span>
								)}
							</div>
						</div>
					)}

					{/* Input Form */}
					<form onSubmit={sendMessage} className="border-t-2 border-slate-200 p-4 bg-white">
						<div className="flex gap-3">
							<input
								type="text"
								value={input}
								onChange={(e) => setInput(e.target.value)}
								placeholder="Describe your symptoms..."
								className="flex-1 input-field py-3 text-base"
								disabled={loading}
							/>
							<button
								type="submit"
								disabled={loading || !input.trim()}
								className="btn-primary px-6 py-3 text-base disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{loading ? '⏳ Sending...' : '📤 Send'}
							</button>
						</div>
					</form>
				</div>

				{/* Footer */}
				<p className="mt-6 text-center text-sm text-slate-500">
					Powered by Google Gemini AI. This is not a medical diagnosis. For emergencies, contact your doctor immediately. 🏥
				</p>
			</div>
		</div>
	);
}


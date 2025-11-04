import React, { useState, useRef } from 'react';

export default function Chatbot() {
	const [messages, setMessages] = useState([
		{ role: 'assistant', content: 'Hi! Describe your symptoms and I’ll suggest possible causes and next steps. This is not a medical diagnosis.' }
	]);
	const [input, setInput] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const listRef = useRef(null);

	const apiKey = process.env.REACT_APP_OPENAI_API_KEY;

	const scrollToBottom = () => {
		if (listRef.current) {
			listRef.current.scrollTop = listRef.current.scrollHeight;
		}
	};

	async function sendMessage(e) {
		e.preventDefault();
		setError('');
		const text = input.trim();
		if (!text) return;
		if (!apiKey) {
			setError('Missing OpenAI API key. Add REACT_APP_OPENAI_API_KEY to .env.local and restart.');
			return;
		}
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			setError('You appear to be offline. Check your connection and try again.');
			return;
		}

		const userMsg = { role: 'user', content: text };
		setMessages((prev) => [...prev, userMsg]);
		setInput('');
		setLoading(true);

		try {
			const sysPrompt = {
				role: 'system',
				content:
					"You are a friendly health assistant. The user will describe symptoms. Reply briefly (3-5 sentences max) with likely common causes and simple next steps (self‑care, when to seek care). Avoid definitive diagnoses or emergencies unless obvious. Always end with: 'This is not a medical diagnosis.'"
			};

			const res = await fetch('https://api.openai.com/v1/chat/completions', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${apiKey}`,
				},
				body: JSON.stringify({
					model: 'gpt-5',
					messages: [sysPrompt, ...messages, userMsg].map(({ role, content }) => ({ role, content })),
					temperature: 0.5,
					max_tokens: 220
				}),
			});

			if (!res.ok) {
				let apiMsg = '';
				try {
					const j = await res.json();
					apiMsg = j?.error?.message || '';
				} catch (_) {
					/* ignore */
				}
				throw new Error(apiMsg || `OpenAI API error (${res.status})`);
			}

			const data = await res.json();
			const reply = data?.choices?.[0]?.message?.content?.trim() || 'Sorry, I could not generate a response. This is not a medical diagnosis.';
			setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
		} catch (err) {
			console.error(err);
			const msg = (err?.message || '').toLowerCase();
			if (msg.includes('incorrect api key') || msg.includes('invalid api key') || msg.includes('unauthorized') || msg.includes('401')) {
				setError('OpenAI rejected the API key. Double‑check REACT_APP_OPENAI_API_KEY in .env.local and restart the dev server.');
			} else if (msg.includes('model') && msg.includes('not found')) {
				setError('Requested model is unavailable. Please ensure your account has access to gpt-5 or switch models.');
			} else if (msg.includes('rate') || msg.includes('429')) {
				setError('Rate limited by OpenAI. Please wait a moment and try again.');
			} else if (msg.includes('offline') || msg.includes('failed to fetch') || msg.includes('network')) {
				setError('Network error. Check your connection or any blockers (VPN/firewall/ad‑block).');
			} else {
				setError('Could not reach OpenAI. Check your network or API key and try again.');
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
					<div className="px-4 pb-2 text-sm text-red-600">{error}</div>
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
			<p className="mt-4 text-xs text-slate-500">Powered by OpenAI. Do not share sensitive information.</p>
		</div>
	);
}


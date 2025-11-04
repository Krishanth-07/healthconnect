import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, doc, deleteDoc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import DiseasePostForm from '../components/DiseasePostForm';

export default function Feed() {
	const [posts, setPosts] = useState([]);
	const [text, setText] = useState('');
	const [tag, setTag] = useState('');
	const [username, setUsername] = useState('');
	const [currentUser, setCurrentUser] = useState(null);
	const [isDiseaseFormOpen, setIsDiseaseFormOpen] = useState(false);
	const navigate = useNavigate();

	useEffect(() => {
		// Listen for auth state changes (optional - for signed in users)
		const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
			setCurrentUser(user);
			
			// If user is logged in, check if they have a profile
			if (user) {
				try {
					const userProfileRef = doc(db, 'users', user.uid);
					const userProfileSnap = await getDoc(userProfileRef);
					if (!userProfileSnap.exists()) {
						// User doesn't have profile, redirect to profile form
						navigate('/profile');
					}
				} catch (e) {
					// If offline or blocked, skip redirect to avoid breaking feed
					console.warn('Profile check skipped:', e?.message || e);
				}
			}
		});

		// Listen for posts in real-time
		if (db) {
			const postsRef = collection(db, 'posts');
			const q = query(postsRef, orderBy('timestamp', 'desc'));
			
			const unsubscribePosts = onSnapshot(q, (snapshot) => {
				const postsData = snapshot.docs.map(doc => ({
					id: doc.id,
					...doc.data()
				}));
				setPosts(postsData);
			}, (error) => {
				// Handle different error types
				if (error?.code === 'permission-denied') {
					console.error('Firestore permission denied. Please check your Firestore security rules.');
					console.error('The "posts" collection requires read permissions for authenticated users.');
				} else if (error?.code === 'unavailable' || error?.message?.includes('offline')) {
					console.warn('Firestore temporarily unavailable - will retry automatically');
				} else {
					console.error('Error loading posts:', error);
				}
			});
			
			return () => {
				unsubscribeAuth();
				unsubscribePosts();
			};
		}
		
		return () => {
			unsubscribeAuth();
		};

	}, [navigate]);

	const handleSubmit = async (e) => {
		e.preventDefault();
		
		if (!text.trim() || !tag.trim()) {
			alert('Please fill in both text and tag fields');
			return;
		}

		// Determine username: use authenticated user's name if signed in, otherwise use input field
		let displayUsername = 'Anonymous';
		if (currentUser) {
			displayUsername = currentUser.displayName || currentUser.email?.split('@')[0] || 'Anonymous';
		} else if (username.trim()) {
			displayUsername = username.trim();
		}

		try {
			const postData = {
				username: displayUsername,
				text: text.trim(),
				tag: tag.trim(),
				timestamp: serverTimestamp()
			};

			// Only add userId if user is signed in
			if (currentUser) {
				postData.userId = currentUser.uid;
			}

			await addDoc(collection(db, 'posts'), postData);

			// Clear form
			setText('');
			setTag('');
			if (!currentUser) {
				setUsername('');
			}
		} catch (error) {
			console.error('Error adding post: ', error);
			alert('Error posting. Please try again.');
		}
	};

	const handleDelete = async (postId, postUserId) => {
		if (!currentUser) {
			alert('You must be signed in to delete posts');
			return;
		}

		if (postUserId !== currentUser.uid) {
			alert('You can only delete your own posts');
			return;
		}

		if (!window.confirm('Are you sure you want to delete this post?')) {
			return;
		}

		try {
			await deleteDoc(doc(db, 'posts', postId));
		} catch (error) {
			console.error('Error deleting post: ', error);
			alert('Error deleting post. Please try again.');
		}
	};

	const formatTimestamp = (timestamp) => {
		if (!timestamp) return 'Just now';
		
		const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
		const now = new Date();
		const diffInSeconds = Math.floor((now - date) / 1000);

		if (diffInSeconds < 60) return 'Just now';
		if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
		if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
		if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;
		
		return date.toLocaleDateString();
	};

	return (
		<div className="p-6 max-w-3xl mx-auto">
			<div className="flex justify-between items-center mb-6">
				<h1 className="text-3xl font-bold text-slate-800">Feed</h1>
				<button
					onClick={() => setIsDiseaseFormOpen(true)}
					className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
				>
					Report Disease
				</button>
			</div>
			
			{/* Disease Post Form Modal */}
			<DiseasePostForm isOpen={isDiseaseFormOpen} onClose={() => setIsDiseaseFormOpen(false)} />
			
			{/* Post Creation Form */}
			<div className="bg-white rounded-lg shadow-md p-6 mb-6">
				<h2 className="text-xl font-semibold mb-4 text-slate-700">Create a Post</h2>
				{currentUser && (
					<div className="mb-4 p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
						Posting as: <span className="font-semibold">{currentUser.displayName || currentUser.email?.split('@')[0] || 'Anonymous'}</span>
					</div>
				)}
				<form onSubmit={handleSubmit} className="space-y-4">
					{!currentUser && (
						<div>
							<label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-2">
								Your Name (optional)
							</label>
							<input
								type="text"
								id="username"
								value={username}
								onChange={(e) => setUsername(e.target.value)}
								placeholder="Enter your name or leave blank for Anonymous"
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
							/>
						</div>
					)}
					<div>
						<label htmlFor="text" className="block text-sm font-medium text-slate-700 mb-2">
							Post Text
						</label>
						<textarea
							id="text"
							value={text}
							onChange={(e) => setText(e.target.value)}
							placeholder="What's on your mind?"
							className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
							rows="4"
							required
						/>
					</div>
					<div>
						<label htmlFor="tag" className="block text-sm font-medium text-slate-700 mb-2">
							Tag
						</label>
						<input
							type="text"
							id="tag"
							value={tag}
							onChange={(e) => setTag(e.target.value)}
							placeholder="e.g., #health, #donation, #community"
							className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
							required
						/>
					</div>
					<button
						type="submit"
						className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium"
					>
						Post
					</button>
				</form>
			</div>

			{/* Posts Display */}
			<div className="space-y-4">
				<h2 className="text-2xl font-semibold mb-4 text-slate-800">All Posts</h2>
				{posts.length === 0 ? (
					<div className="bg-white rounded-lg shadow-md p-8 text-center text-slate-500">
						No posts yet. Be the first to post!
					</div>
				) : (
					posts.map((post) => (
						<div key={post.id} className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
							<div className="flex items-start justify-between mb-3">
								<div className="flex items-center gap-3">
									<div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
										<span className="text-blue-600 font-semibold">
											{post.username?.charAt(0).toUpperCase() || 'U'}
										</span>
									</div>
									<div>
										<p className="font-semibold text-slate-800">{post.username || 'Anonymous'}</p>
										<p className="text-sm text-slate-500">{formatTimestamp(post.timestamp)}</p>
									</div>
								</div>
								<div className="flex items-center gap-2">
									<span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm font-medium">
										{post.tag}
									</span>
									{currentUser && post.userId === currentUser.uid && (
										<button
											onClick={() => handleDelete(post.id, post.userId)}
											className="text-red-600 hover:text-red-700 hover:bg-red-50 p-2 rounded transition-colors"
											title="Delete post"
										>
											<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
												<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
											</svg>
										</button>
									)}
								</div>
							</div>
							<p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{post.text}</p>
						</div>
					))
				)}
			</div>
		</div>
	);
}


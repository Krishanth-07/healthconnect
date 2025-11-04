import React, { useState } from 'react';
import { auth, db } from '../firebase';
import { 
	createUserWithEmailAndPassword, 
	signInWithEmailAndPassword, 
	updateProfile,
	signInWithPopup,
	GoogleAuthProvider
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

export default function Auth() {
	const [isLogin, setIsLogin] = useState(true);
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [displayName, setDisplayName] = useState('');
	const [error, setError] = useState('');
	const [loading, setLoading] = useState(false);
	const [googleLoading, setGoogleLoading] = useState(false);
	const navigate = useNavigate();
	const googleProvider = new GoogleAuthProvider();

	const handleSubmit = async (e) => {
		e.preventDefault();
		setError('');
		setLoading(true);

		try {
			if (isLogin) {
				// Login
				const userCredential = await signInWithEmailAndPassword(auth, email, password);
				// Check if user has profile
				const userProfileRef = doc(db, 'users', userCredential.user.uid);
				const userProfileSnap = await getDoc(userProfileRef);
				if (userProfileSnap.exists()) {
					navigate('/');
				} else {
					navigate('/profile');
				}
			} else {
				// Signup
				const userCredential = await createUserWithEmailAndPassword(auth, email, password);
				if (displayName.trim()) {
					await updateProfile(userCredential.user, {
						displayName: displayName.trim()
					});
				}
				// Redirect new users to profile form
				navigate('/profile');
			}
		} catch (error) {
			let errorMessage = 'An error occurred. Please try again.';
			
			if (error.code === 'auth/configuration-not-found') {
				errorMessage = 'Firebase Authentication is not configured. Please enable Authentication in Firebase Console and ensure Email/Password provider is enabled.';
			} else if (error.code === 'auth/email-already-in-use') {
				errorMessage = 'This email is already registered. Please sign in instead.';
			} else if (error.code === 'auth/invalid-email') {
				errorMessage = 'Invalid email address.';
			} else if (error.code === 'auth/weak-password') {
				errorMessage = 'Password should be at least 6 characters.';
			} else if (error.code === 'auth/user-not-found') {
				errorMessage = 'No account found with this email. Please sign up first.';
			} else if (error.code === 'auth/wrong-password') {
				errorMessage = 'Incorrect password. Please try again.';
			} else if (error.message) {
				errorMessage = error.message;
			}
			
			setError(errorMessage);
		} finally {
			setLoading(false);
		}
	};

	const handleGoogleSignIn = async () => {
		setError('');
		setGoogleLoading(true);

		try {
			const result = await signInWithPopup(auth, googleProvider);
			
			// Wait a moment for auth state to update
			await new Promise(resolve => setTimeout(resolve, 100));
			
			// Check if user has profile
			const userProfileRef = doc(db, 'users', result.user.uid);
			const userProfileSnap = await getDoc(userProfileRef);
			
			if (userProfileSnap.exists()) {
				// User has profile, go to feed
				navigate('/', { replace: true });
			} else {
				// New user - redirect to profile form
				navigate('/profile', { replace: true });
			}
		} catch (error) {
			let errorMessage = 'An error occurred with Google sign-in. Please try again.';
			
			if (error.code === 'auth/popup-closed-by-user') {
				errorMessage = 'Sign-in popup was closed. Please try again.';
			} else if (error.code === 'auth/popup-blocked') {
				errorMessage = 'Pop-up was blocked by your browser. Please allow pop-ups and try again.';
			} else if (error.code === 'auth/configuration-not-found') {
				errorMessage = 'Google Authentication is not configured. Please enable Google sign-in in Firebase Console.';
			} else if (error.code === 'auth/account-exists-with-different-credential') {
				errorMessage = 'An account already exists with this email using a different sign-in method.';
			} else if (error.message) {
				errorMessage = error.message;
			}
			
			setError(errorMessage);
		} finally {
			setGoogleLoading(false);
		}
	};

	return (
		<div className="min-h-screen flex items-center justify-center bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
			<div className="max-w-md w-full space-y-8">
				<div>
					<h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900">
						{isLogin ? 'Sign in to your account' : 'Create a new account'}
					</h2>
				</div>
				<form className="mt-8 space-y-6 bg-white p-8 rounded-lg shadow-md" onSubmit={handleSubmit}>
					{error && (
						<div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
							{error}
						</div>
					)}
					
					<div className="space-y-4">
						{!isLogin && (
							<div>
								<label htmlFor="displayName" className="block text-sm font-medium text-slate-700 mb-2">
									Display Name (optional)
								</label>
								<input
									id="displayName"
									type="text"
									value={displayName}
									onChange={(e) => setDisplayName(e.target.value)}
									placeholder="Your name"
									className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
								/>
							</div>
						)}
						
						<div>
							<label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-2">
								Email address
							</label>
							<input
								id="email"
								type="email"
								required
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								placeholder="your@email.com"
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
							/>
						</div>
						
						<div>
							<label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-2">
								Password
							</label>
							<input
								id="password"
								type="password"
								required
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								placeholder="••••••••"
								minLength={6}
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
							/>
							{!isLogin && (
								<p className="mt-1 text-xs text-slate-500">Password must be at least 6 characters</p>
							)}
						</div>
					</div>

					<div>
						<button
							type="submit"
							disabled={loading || googleLoading}
							className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
						>
							{loading ? 'Processing...' : isLogin ? 'Sign in' : 'Sign up'}
						</button>
					</div>

					<div className="relative my-6">
						<div className="absolute inset-0 flex items-center">
							<div className="w-full border-t border-slate-300"></div>
						</div>
						<div className="relative flex justify-center text-sm">
							<span className="px-2 bg-white text-slate-500">Or continue with</span>
						</div>
					</div>

					<div>
						<button
							type="button"
							onClick={handleGoogleSignIn}
							disabled={loading || googleLoading}
							className="w-full flex items-center justify-center gap-3 bg-white border-2 border-slate-300 text-slate-700 py-2 px-4 rounded-lg hover:bg-slate-50 hover:border-slate-400 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
						>
							{googleLoading ? (
								<span>Signing in with Google...</span>
							) : (
								<>
									<svg className="w-5 h-5" viewBox="0 0 24 24">
										<path
											fill="#4285F4"
											d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
										/>
										<path
											fill="#34A853"
											d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
										/>
										<path
											fill="#FBBC05"
											d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
										/>
										<path
											fill="#EA4335"
											d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
										/>
									</svg>
									<span>Sign {isLogin ? 'in' : 'up'} with Google</span>
								</>
							)}
						</button>
					</div>

					<div className="text-center">
						<button
							type="button"
							onClick={() => {
								setIsLogin(!isLogin);
								setError('');
								setEmail('');
								setPassword('');
								setDisplayName('');
							}}
							className="text-blue-600 hover:text-blue-700 text-sm font-medium"
						>
							{isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}


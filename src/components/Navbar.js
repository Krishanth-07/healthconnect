import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { auth } from '../firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';

export default function Navbar() {
	const [currentUser, setCurrentUser] = useState(null);
	const navigate = useNavigate();

	useEffect(() => {
		const unsubscribe = onAuthStateChanged(auth, (user) => {
			setCurrentUser(user);
		});

		return () => unsubscribe();
	}, []);

	const handleSignOut = async () => {
		try {
			await signOut(auth);
			navigate('/');
		} catch (error) {
			console.error('Error signing out:', error);
		}
	};

	return (
		<nav className="bg-white border-b border-slate-200">
			<div className="max-w-6xl mx-auto px-4">
				<div className="flex items-center justify-between h-14">
					<div className="text-blue-600 font-bold">HealthConnect</div>
					<div className="flex items-center gap-4">
						{currentUser && (
							<>
								<NavLink to="/" end className={({ isActive }) => `px-3 py-1 rounded ${isActive ? 'text-white bg-blue-600' : 'text-slate-700 hover:text-blue-600'}`}>Feed</NavLink>
								<NavLink to="/donors" className={({ isActive }) => `px-3 py-1 rounded ${isActive ? 'text-white bg-blue-600' : 'text-slate-700 hover:text-blue-600'}`}>Donor Board</NavLink>
								<NavLink to="/chatbot" className={({ isActive }) => `px-3 py-1 rounded ${isActive ? 'text-white bg-blue-600' : 'text-slate-700 hover:text-blue-600'}`}>Chatbot</NavLink>
								<NavLink to="/heatmap" className={({ isActive }) => `px-3 py-1 rounded ${isActive ? 'text-white bg-blue-600' : 'text-slate-700 hover:text-blue-600'}`}>Disease Heatmap</NavLink>
							</>
						)}
						{currentUser ? (
							<div className="flex items-center gap-3 ml-2">
								<div className="flex items-center gap-2">
									<div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
										<span className="text-blue-600 font-semibold text-sm">
											{currentUser.displayName?.charAt(0).toUpperCase() || currentUser.email?.charAt(0).toUpperCase() || 'U'}
										</span>
									</div>
									<span className="text-sm text-slate-700 hidden sm:inline">
										{currentUser.displayName || currentUser.email?.split('@')[0] || 'User'}
									</span>
								</div>
								<button
									onClick={handleSignOut}
									className="px-3 py-1 rounded text-sm text-slate-700 hover:text-red-600 hover:bg-red-50 transition-colors"
								>
									Sign Out
								</button>
							</div>
						) : (
							<NavLink 
								to="/auth" 
								className="px-3 py-1 rounded text-sm text-white bg-blue-600 hover:bg-blue-700 transition-colors"
							>
								Sign In
							</NavLink>
						)}
					</div>
				</div>
			</div>
		</nav>
	);
}


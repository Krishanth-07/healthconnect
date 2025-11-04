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
		<nav className="bg-white border-b-2 border-primary-100 shadow-soft sticky top-0 z-50">
			<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
				<div className="flex items-center justify-between h-16">
					<NavLink to="/" className="flex items-center gap-2 group">
						<div className="text-2xl">🏥</div>
						<span className="text-2xl font-display font-bold text-primary group-hover:text-primary-600 transition-colors">
							HealthConnect
						</span>
					</NavLink>
					<div className="flex items-center gap-2 sm:gap-4">
						{currentUser && (
							<>
								<NavLink 
									to="/" 
									end 
									className={({ isActive }) => 
										`px-4 py-2 rounded-xl font-medium text-sm transition-all duration-200 ${
											isActive 
												? 'text-white bg-primary shadow-soft' 
												: 'text-slate-600 hover:text-primary hover:bg-primary-50'
										}`
									}
								>
									📋 Feed
								</NavLink>
								<NavLink 
									to="/donors" 
									className={({ isActive }) => 
										`px-4 py-2 rounded-xl font-medium text-sm transition-all duration-200 ${
											isActive 
												? 'text-white bg-primary shadow-soft' 
												: 'text-slate-600 hover:text-primary hover:bg-primary-50'
										}`
									}
								>
									🩸 Donors
								</NavLink>
								<NavLink 
									to="/chatbot" 
									className={({ isActive }) => 
										`px-4 py-2 rounded-xl font-medium text-sm transition-all duration-200 ${
											isActive 
												? 'text-white bg-primary shadow-soft' 
												: 'text-slate-600 hover:text-primary hover:bg-primary-50'
										}`
									}
								>
									💬 AI Chat
								</NavLink>
								<NavLink 
									to="/heatmap" 
									className={({ isActive }) => 
										`px-4 py-2 rounded-xl font-medium text-sm transition-all duration-200 ${
											isActive 
												? 'text-white bg-primary shadow-soft' 
												: 'text-slate-600 hover:text-primary hover:bg-primary-50'
										}`
									}
								>
									🗺️ Heatmap
								</NavLink>
							</>
						)}
						{currentUser ? (
							<div className="flex items-center gap-3 ml-2 pl-3 border-l-2 border-primary-100">
								<div className="flex items-center gap-2">
									<div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center shadow-soft">
										<span className="text-primary font-semibold text-sm">
											{currentUser.displayName?.charAt(0).toUpperCase() || currentUser.email?.charAt(0).toUpperCase() || 'U'}
										</span>
									</div>
									<span className="text-sm font-medium text-slate-700 hidden md:inline">
										{currentUser.displayName || currentUser.email?.split('@')[0] || 'User'}
									</span>
								</div>
								<button
									onClick={handleSignOut}
									className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 transition-all duration-200"
								>
									Sign Out
								</button>
							</div>
						) : (
							<NavLink 
								to="/auth" 
								className="btn-primary text-sm px-4 py-2"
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


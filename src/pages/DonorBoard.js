import React, { useEffect, useMemo, useState, useRef } from 'react';
import { db, auth } from '../firebase';
import {
	collection,
	addDoc,
	onSnapshot,
	query,
	orderBy,
	where,
	serverTimestamp,
		doc,
		getDoc,
		updateDoc,
		getDocs,
		setDoc
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';

export default function DonorBoard() {
	const [currentUser, setCurrentUser] = useState(null);
	const [loading, setLoading] = useState(true);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState('');
	const [donors, setDonors] = useState([]);
	const [existingDonorId, setExistingDonorId] = useState(null);
	const [isEditing, setIsEditing] = useState(false);
	const [bloodGroupFilter, setBloodGroupFilter] = useState('');
	const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
	const [requestData, setRequestData] = useState({
		bloodGroup: '',
		patientName: '',
		hospitalName: '',
		location: '',
		urgency: 'normal',
		contactNumber: '',
		additionalNotes: ''
	});
	const [requestSubmitting, setRequestSubmitting] = useState(false);
	const [requestSuccess, setRequestSuccess] = useState(false);
	const [bloodRequests, setBloodRequests] = useState([]);
	const [selectedRequestForChat, setSelectedRequestForChat] = useState(null);
	const [chatMessages, setChatMessages] = useState([]);
	const [chatInput, setChatInput] = useState('');
	const [isChatOpen, setIsChatOpen] = useState(false);
	const [activeChats, setActiveChats] = useState([]);
	const [donorChatRequests, setDonorChatRequests] = useState([]);
	const [activeTab, setActiveTab] = useState('donors'); // 'donors', 'requests', 'chatRequests'
	const chatMessagesRef = useRef(null);
	const navigate = useNavigate();

	// Form state (prefilled from profile where possible)
	const [formData, setFormData] = useState({
		username: '',
		age: '',
		gender: '',
		address: '',
		bloodGroup: '',
		height: '',
		weight: '',
		allergy: '',
		allergyDetails: '',
		medicalHistory: {
			diabetes: false,
			asthma: false,
			anemia: false,
			bp: false,
			cholesterol: false,
			others: false
		},
		addictions: {
			smoking: false,
			drinking: false,
			drugs: false,
			others: false
		},
		presentIllness: {
			cold: false,
			fever: false,
			others: false
		},
		presentIllnessOthers: '',
		medications: '',
		dietaryPreference: '',
		bloodDonationHistory: '',

		// Additional mandatory screening
		lastDonationDate: '',
		recentInfectionOrFever: '', // yes/no
		antibioticsLast48h: '', // yes/no
		recentTravel14d: '', // yes/no
		tattooOrPiercing6m: '', // yes/no
		alcohol24h: '', // yes/no
		slept6h: '', // yes/no
		eatenLast4h: '', // yes/no
		vaccinated14d: '', // yes/no
		hormonalImbalance: '', // yes/no
		dogBites1Year: '', // yes/no
		bloodTransfusion1Year: '', // yes/no
		pregnancyOrLactating: '', // yes/no/na (for women)
		hemoglobinKnown: '', // optional text
		consent: false
	});

	useEffect(() => {
		// Auth check and profile validation
		const unsub = onAuthStateChanged(auth, async (user) => {
			setCurrentUser(user);
			
			if (user) {
				// Check if user has profile - mandatory
				try {
					// Check if we're online before trying to fetch
					if (typeof navigator !== 'undefined' && !navigator.onLine) {
						console.warn('Offline - cannot check profile. Allowing access.');
						setLoading(false);
						return;
					}
					
					if (!db) {
						console.warn('Firestore not available');
						setLoading(false);
						return;
					}
					
					const userRef = doc(db, 'users', user.uid);
					const snap = await getDoc(userRef);
					
					if (!snap.exists()) {
						// User doesn't have profile - redirect to profile page
						navigate('/profile', { replace: true });
						return;
					}
					
					// Profile exists - load and pre-fill form
					const p = snap.data();
					setFormData((prev) => ({
						...prev,
						username: p.username || prev.username,
						age: p.age ? String(p.age) : prev.age,
						gender: p.gender || prev.gender,
						address: p.address || prev.address,
						bloodGroup: p.bloodGroup || prev.bloodGroup,
						height: p.height ? String(p.height) : prev.height,
						weight: p.weight ? String(p.weight) : prev.weight,
						allergy: p.allergy || prev.allergy,
						allergyDetails: p.allergyDetails || prev.allergyDetails,
						medicalHistory: p.medicalHistory || prev.medicalHistory,
						addictions: p.addictions || prev.addictions,
						presentIllness: p.presentIllness || prev.presentIllness,
						presentIllnessOthers: p.presentIllnessOthers || prev.presentIllnessOthers,
						medications: p.medications || prev.medications,
						dietaryPreference: p.dietaryPreference || prev.dietaryPreference,
						bloodDonationHistory: p.bloodDonationHistory || prev.bloodDonationHistory,
						hormonalImbalance: p.hormonalImbalance || prev.hormonalImbalance,
						pregnancyOrLactating:
							p.gender === 'female' ? (p.pregnancyLactating ? 'yes' : (prev.pregnancyOrLactating || '')) : 'na'
					}));

					// Check if user already has a donor record
					try {
						const donorsQuery = query(
							collection(db, 'donors'),
							where('userId', '==', user.uid)
						);
						const donorSnapshot = await getDocs(donorsQuery);
						
						if (!donorSnapshot.empty) {
							// User has existing donor record - load it
							const donorDoc = donorSnapshot.docs[0];
							const donorData = donorDoc.data();
							setExistingDonorId(donorDoc.id);
							setIsEditing(true);
							
							// Pre-fill form with existing donor data
							setFormData((prev) => ({
								...prev,
								username: donorData.username || prev.username,
								age: donorData.age ? String(donorData.age) : prev.age,
								gender: donorData.gender || prev.gender,
								address: donorData.address || prev.address,
								bloodGroup: donorData.bloodGroup || prev.bloodGroup,
								height: donorData.height ? String(donorData.height) : prev.height,
								weight: donorData.weight ? String(donorData.weight) : prev.weight,
								allergy: donorData.allergy || prev.allergy,
								allergyDetails: donorData.allergyDetails || prev.allergyDetails,
								medicalHistory: donorData.medicalHistory || prev.medicalHistory,
								addictions: donorData.addictions || prev.addictions,
								presentIllness: donorData.presentIllness || prev.presentIllness,
								presentIllnessOthers: donorData.presentIllnessOthers || prev.presentIllnessOthers,
								medications: donorData.medications || prev.medications,
								dietaryPreference: donorData.dietaryPreference || prev.dietaryPreference,
								bloodDonationHistory: donorData.bloodDonationHistory || prev.bloodDonationHistory,
								lastDonationDate: donorData.lastDonationDate || prev.lastDonationDate,
								recentInfectionOrFever: donorData.recentInfectionOrFever || prev.recentInfectionOrFever,
								antibioticsLast48h: donorData.antibioticsLast48h || prev.antibioticsLast48h,
								recentTravel14d: donorData.recentTravel14d || prev.recentTravel14d,
								tattooOrPiercing6m: donorData.tattooOrPiercing6m || prev.tattooOrPiercing6m,
								alcohol24h: donorData.alcohol24h || prev.alcohol24h,
								slept6h: donorData.slept6h || prev.slept6h,
								eatenLast4h: donorData.eatenLast4h || prev.eatenLast4h,
								vaccinated14d: donorData.vaccinated14d || prev.vaccinated14d,
								hormonalImbalance: donorData.hormonalImbalance || prev.hormonalImbalance,
								dogBites1Year: donorData.dogBites1Year || prev.dogBites1Year,
								bloodTransfusion1Year: donorData.bloodTransfusion1Year || prev.bloodTransfusion1Year,
								pregnancyOrLactating: donorData.pregnancyOrLactating || prev.pregnancyOrLactating,
								hemoglobinKnown: donorData.hemoglobinKnown || prev.hemoglobinKnown,
								consent: donorData.consent || false
							}));
						}
					} catch (donorError) {
						console.error('Error checking existing donor record:', donorError);
						// Continue with form loading even if donor check fails
					}
				} catch (e) {
					console.error('Profile check error:', e);
					// If offline or error, check error message
					if (e?.code === 'permission-denied') {
						console.error('Firestore permission denied. Please check your Firestore security rules.');
						console.error('The "users" collection requires read permissions for authenticated users.');
						// Still allow access but don't redirect
					} else if (e?.message?.includes('offline') || e?.code === 'unavailable') {
						console.warn('Network error - allowing access but profile check failed');
						// Allow access but don't pre-fill
					} else {
						// For other errors, still allow access
						console.warn('Profile check failed, allowing access');
					}
				}
			}
			
			setLoading(false);
		});
		
		return () => unsub();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		// Real-time donors list - only if db is available
		if (!db) {
			console.warn('Firestore not available - donors list disabled');
			return;
		}
		
		const qy = query(collection(db, 'donors'), orderBy('createdAt', 'desc'));
		const unsub = onSnapshot(qy, (snap) => {
			const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
			setDonors(rows);
			
			// Update existingDonorId if user's donor record exists
			if (currentUser) {
				const userDonor = rows.find(d => d.userId === currentUser.uid);
				if (userDonor && !existingDonorId) {
					setExistingDonorId(userDonor.id);
					setIsEditing(true);
				}
			}
		}, (error) => {
			// Handle different error types
			if (error?.code === 'permission-denied') {
				console.error('Firestore permission denied. Please check your Firestore security rules.');
				console.error('The "donors" collection requires read permissions for authenticated users.');
			} else if (error?.code === 'unavailable' || error?.message?.includes('offline')) {
				console.warn('Firestore temporarily unavailable - will retry automatically');
			} else {
				console.error('Error loading donors:', error);
			}
		});
		return () => unsub();
	}, [currentUser, existingDonorId]);

	// Real-time blood requests list
	useEffect(() => {
		if (!db) {
			return;
		}
		
		const requestsQuery = query(collection(db, 'bloodRequests'), orderBy('createdAt', 'desc'));
		const unsubRequests = onSnapshot(requestsQuery, (snap) => {
			const requests = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
			setBloodRequests(requests);
		}, (error) => {
			if (error?.code === 'permission-denied') {
				console.error('Firestore permission denied for bloodRequests collection.');
			} else if (error?.code === 'unavailable' || error?.message?.includes('offline')) {
				console.warn('Firestore temporarily unavailable - will retry automatically');
			} else {
				console.error('Error loading blood requests:', error);
			}
		});
		return () => unsubRequests();
	}, []);

	// Load active chats for current user (both as requester and donor)
	useEffect(() => {
		if (!db || !currentUser) {
			return;
		}

		const chatsQuery = query(collection(db, 'chats'));
		const unsubChats = onSnapshot(chatsQuery, async (snap) => {
			const chats = [];
			const donorChats = [];
			
			for (const chatDoc of snap.docs) {
				const chatData = chatDoc.data();
				// Check if current user is either requester or donor
				if (chatData.requesterId === currentUser.uid || chatData.donorId === currentUser.uid) {
					// Get the corresponding request
					const requestId = chatData.requestId;
					const requestRef = doc(db, 'bloodRequests', requestId);
					const requestSnap = await getDoc(requestRef);
					
					if (requestSnap.exists()) {
						const chatInfo = {
							chatId: chatDoc.id,
							requestId: requestId,
							request: { id: requestSnap.id, ...requestSnap.data() },
							chatData: chatData,
							isRequester: chatData.requesterId === currentUser.uid,
							otherUserName: chatData.requesterId === currentUser.uid 
								? chatData.donorName 
								: chatData.requesterName
						};
						
						chats.push(chatInfo);
						
						// If user is the donor, add to donor chat requests
						if (chatData.donorId === currentUser.uid) {
							donorChats.push(chatInfo);
						}
					}
				}
			}
			setActiveChats(chats);
			setDonorChatRequests(donorChats);
		}, (error) => {
			console.error('Error loading active chats:', error);
		});

		return () => unsubChats();
	}, [currentUser]);

	// Load unread chat requests for donors (blood requests matching their blood group)
	useEffect(() => {
		if (!db || !currentUser) {
			return;
		}

		// Get current user's donor record to find their blood group
		const getDonorBloodGroup = async () => {
			try {
				const donorQuery = query(
					collection(db, 'donors'),
					where('userId', '==', currentUser.uid)
				);
				const donorSnapshot = await getDocs(donorQuery);
				
				if (!donorSnapshot.empty) {
					const donorData = donorSnapshot.docs[0].data();
					const userBloodGroup = donorData.bloodGroup;
					
					if (userBloodGroup) {
						// Get blood requests matching donor's blood group
						const requestsQuery = query(
							collection(db, 'bloodRequests'),
							where('bloodGroup', '==', userBloodGroup),
							where('status', '==', 'pending'),
							orderBy('createdAt', 'desc')
						);
						
						const unsubRequests = onSnapshot(requestsQuery, async (snap) => {
							const requests = [];
							for (const requestDoc of snap.docs) {
								const requestData = requestDoc.data();
								// Check if there's already a chat for this request with this donor
								const chatId = `request_${requestDoc.id}`;
								const chatRef = doc(db, 'chats', chatId);
								const chatSnap = await getDoc(chatRef);
								
								// Only show if no chat exists yet or if donor is not yet in the chat
								if (!chatSnap.exists() || chatSnap.data().donorId !== currentUser.uid) {
									requests.push({
										id: requestDoc.id,
										...requestData,
										hasExistingChat: chatSnap.exists()
									});
								}
							}
							setDonorChatRequests(prev => {
								// Merge with existing chats, removing duplicates
								const existingRequestIds = prev.map(r => r.requestId || r.id);
								const newRequests = requests.filter(r => !existingRequestIds.includes(r.id));
								return [...prev, ...newRequests];
							});
						}, (error) => {
							console.error('Error loading donor chat requests:', error);
						});
						
						return () => unsubRequests();
					}
				}
			} catch (error) {
				console.error('Error getting donor blood group:', error);
			}
		};

		getDonorBloodGroup();
	}, [currentUser]);

	// Real-time chat messages for selected request
	useEffect(() => {
		if (!db || !selectedRequestForChat) {
			return;
		}

		const chatId = `request_${selectedRequestForChat.id}`;
		const messagesQuery = query(
			collection(db, 'chats', chatId, 'messages'),
			orderBy('timestamp', 'asc')
		);
		
		const unsubMessages = onSnapshot(messagesQuery, (snap) => {
			const messages = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
			setChatMessages(messages);
			
			// Auto-scroll to bottom when new messages arrive
			setTimeout(() => {
				if (chatMessagesRef.current) {
					chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
				}
			}, 100);
		}, (error) => {
			console.error('Error loading chat messages:', error);
		});

		return () => unsubMessages();
	}, [selectedRequestForChat]);

	const handleChange = (e) => {
		const { name, value, type, checked } = e.target;
		if (name.startsWith('medicalHistory.')) {
			const field = name.split('.')[1];
			setFormData((prev) => ({
				...prev,
				medicalHistory: { ...prev.medicalHistory, [field]: checked }
			}));
			return;
		}
		if (name.startsWith('addictions.')) {
			const field = name.split('.')[1];
			setFormData((prev) => ({
				...prev,
				addictions: { ...prev.addictions, [field]: checked }
			}));
			return;
		}
		if (name.startsWith('presentIllness.')) {
			const field = name.split('.')[1];
			setFormData((prev) => ({
				...prev,
				presentIllness: { ...prev.presentIllness, [field]: checked }
			}));
			return;
		}
		setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
	};

	const computedEligibility = useMemo(() => {
		// Simple heuristics for eligibility badge
		const issues = [];
		if (formData.recentInfectionOrFever === 'yes') issues.push('Recent infection/fever');
		if (formData.antibioticsLast48h === 'yes') issues.push('Antibiotics <48h');
		if (formData.alcohol24h === 'yes') issues.push('Alcohol <24h');
		if (formData.vaccinated14d === 'yes') issues.push('Vaccinated <14d');
		if (formData.tattooOrPiercing6m === 'yes') issues.push('Tattoo/Piercing <6m');
		if (formData.slept6h === 'no') issues.push('Sleep <6h');
		if (formData.eatenLast4h === 'no') issues.push('No food <4h');
		if (formData.hormonalImbalance === 'yes') issues.push('Hormonal issues');
		if (formData.dogBites1Year === 'yes') issues.push('Dog bites <1y');
		if (formData.bloodTransfusion1Year === 'yes') issues.push('Blood transfusion <1y');
		if (formData.gender === 'female' && formData.pregnancyOrLactating === 'yes') issues.push('Pregnancy/Lactation');
		return issues.length ? `Review: ${issues.join(', ')}` : 'Likely eligible';
	}, [formData]);

	// Filter donors by blood group
	const filteredDonors = useMemo(() => {
		if (!bloodGroupFilter) {
			return donors;
		}
		return donors.filter(donor => donor.bloodGroup === bloodGroupFilter);
	}, [donors, bloodGroupFilter]);

	// Get unique blood groups from donors
	const availableBloodGroups = useMemo(() => {
		const groups = new Set();
		donors.forEach(donor => {
			if (donor.bloodGroup) {
				groups.add(donor.bloodGroup);
			}
		});
		return Array.from(groups).sort();
	}, [donors]);

	const handleRequestChange = (e) => {
		const { name, value } = e.target;
		setRequestData(prev => ({ ...prev, [name]: value }));
	};

	const handleRequestSubmit = async (e) => {
		e.preventDefault();
		setRequestSubmitting(true);
		setRequestSuccess(false);

		if (!currentUser) {
			setError('Please sign in to request a donor');
			setRequestSubmitting(false);
			return;
		}

		if (!requestData.bloodGroup) {
			setError('Please select a blood group');
			setRequestSubmitting(false);
			return;
		}

		try {
			if (typeof navigator !== 'undefined' && !navigator.onLine) {
				setError('You appear to be offline. Please check your internet connection and try again.');
				setRequestSubmitting(false);
				return;
			}

			const requestDoc = {
				...requestData,
				requestedBy: currentUser.uid,
				requestedByUsername: currentUser.displayName || currentUser.email?.split('@')[0] || 'Anonymous',
				status: 'pending',
				createdAt: serverTimestamp()
			};

			await addDoc(collection(db, 'bloodRequests'), requestDoc);
			
			setRequestSuccess(true);
			setError('');
			setRequestData({
				bloodGroup: '',
				patientName: '',
				hospitalName: '',
				location: '',
				urgency: 'normal',
				contactNumber: '',
				additionalNotes: ''
			});

			// Close modal after 2 seconds
			setTimeout(() => {
				setIsRequestModalOpen(false);
				setRequestSuccess(false);
			}, 2000);
		} catch (err) {
			console.error('Error submitting blood request:', err);
			let msg = 'Failed to submit blood request';
			if (err?.code === 'permission-denied') {
				msg = 'Permission denied. Please check your Firestore security rules.';
			} else if ((err?.message || '').toLowerCase().includes('offline')) {
				msg = 'Network error: client appears offline. Please retry.';
			}
			setError(msg);
		} finally {
			setRequestSubmitting(false);
		}
	};

	const handleOpenChat = (request) => {
		setSelectedRequestForChat(request);
		setIsChatOpen(true);
		setChatMessages([]);
		setChatInput('');
	};

	const handleCloseChat = () => {
		setIsChatOpen(false);
		setSelectedRequestForChat(null);
		setChatMessages([]);
		setChatInput('');
	};

	const handleSendMessage = async (e) => {
		e.preventDefault();
		
		if (!chatInput.trim() || !selectedRequestForChat || !currentUser) {
			return;
		}

		try {
			if (typeof navigator !== 'undefined' && !navigator.onLine) {
				setError('You appear to be offline. Please check your internet connection and try again.');
				return;
			}

			const chatId = `request_${selectedRequestForChat.id}`;
			const messageData = {
				text: chatInput.trim(),
				senderId: currentUser.uid,
				senderName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Anonymous',
				timestamp: serverTimestamp()
			};

			// Create chat document if it doesn't exist, then add message
			const chatRef = doc(db, 'chats', chatId);
			const chatDoc = await getDoc(chatRef);
			
			if (!chatDoc.exists()) {
				await setDoc(chatRef, {
					requestId: selectedRequestForChat.id,
					requesterId: selectedRequestForChat.requestedBy,
					requesterName: selectedRequestForChat.requestedByUsername,
					donorId: currentUser.uid,
					donorName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Anonymous',
					createdAt: serverTimestamp()
				});
			}

			await addDoc(collection(db, 'chats', chatId, 'messages'), messageData);
			setChatInput('');
			
			// Auto-scroll to bottom after sending
			setTimeout(() => {
				if (chatMessagesRef.current) {
					chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
				}
			}, 100);
		} catch (err) {
			console.error('Error sending message:', err);
			setError('Failed to send message. Please try again.');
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

	const handleSubmit = async (e) => {
		e.preventDefault();
		setError('');
		if (!currentUser) {
			setError('Please sign in to submit');
			return;
		}
		// Minimal required validations
		if (!formData.username || !formData.age || !formData.bloodGroup) {
			setError('Please complete required fields (name, age, blood group)');
			return;
		}
		if (!formData.consent) {
			setError('You must consent to donate');
			return;
		}
		try {
			setSubmitting(true);
			if (typeof navigator !== 'undefined' && !navigator.onLine) {
				setError('You appear to be offline. Please check your internet connection and try again.');
				setSubmitting(false);
				return;
			}

			const donorData = {
				...formData,
				age: parseInt(formData.age, 10),
				height: formData.height ? parseFloat(formData.height) : null,
				weight: formData.weight ? parseFloat(formData.weight) : null,
				eligibilityNote: computedEligibility,
				userId: currentUser.uid,
			};

			if (isEditing && existingDonorId) {
				// Update existing donor record
				const donorRef = doc(db, 'donors', existingDonorId);
				await updateDoc(donorRef, {
					...donorData,
					updatedAt: serverTimestamp()
				});
				setError('');
				alert('Donor information updated successfully');
			} else {
				// Create new donor record
				await addDoc(collection(db, 'donors'), {
					...donorData,
					createdAt: serverTimestamp()
				});
				setError('');
				alert('Donor information submitted successfully');
				// After successful creation, the real-time listener will update existingDonorId
			}
		} catch (err) {
			console.error(err);
			let msg = 'Failed to submit donor info';
			if (err?.code === 'permission-denied') {
				msg = 'Permission denied. Please check your Firestore security rules. The "donors" collection requires write permissions for authenticated users.';
			} else if ((err?.message || '').toLowerCase().includes('offline')) {
				msg = 'Network error: client appears offline. Please retry.';
			}
			setError(msg);
		} finally {
			setSubmitting(false);
		}
	};

	if (loading) {
		return (
			<div className="min-h-screen bg-secondary flex items-center justify-center">
				<div className="text-center">
					<div className="text-6xl mb-4 animate-pulse">🩸</div>
					<div className="text-xl font-display font-semibold text-slate-600">Checking authentication...</div>
				</div>
			</div>
		);
	}

		return (
		<div className="min-h-screen bg-secondary py-8">
			<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
				{/* Header */}
				<div className="mb-8">
					<div className="flex items-center gap-3 mb-4">
						<div className="text-4xl">🩸</div>
						<div>
							<h1 className="text-4xl font-display font-bold text-slate-800 mb-2">
								{isEditing ? 'Update Donor Details' : 'Donor Board'}
							</h1>
							<p className="text-slate-600 text-lg">Connect with blood donors 💚</p>
						</div>
					</div>
					
					{/* Tabs for Navigation */}
					<div className="card p-0 mb-6">
						<div className="flex space-x-2 p-2 bg-secondary rounded-2xl">
							<button
								onClick={() => setActiveTab('donors')}
								className={`px-6 py-3 font-medium text-sm rounded-xl transition-all duration-200 ${
									activeTab === 'donors'
										? 'bg-primary text-white shadow-soft'
										: 'text-slate-600 hover:text-primary hover:bg-primary-50'
								}`}
							>
								🩸 Donor Registration
							</button>
							<button
								onClick={() => setActiveTab('requests')}
								className={`px-6 py-3 font-medium text-sm rounded-xl transition-all duration-200 relative ${
									activeTab === 'requests'
										? 'bg-primary text-white shadow-soft'
										: 'text-slate-600 hover:text-primary hover:bg-primary-50'
								}`}
							>
								📋 Blood Requests
								{bloodRequests.length > 0 && (
									<span className="ml-2 px-2 py-0.5 text-xs bg-white text-primary rounded-full font-bold">
										{bloodRequests.length}
									</span>
								)}
							</button>
							{existingDonorId && (
								<button
									onClick={() => setActiveTab('chatRequests')}
									className={`px-6 py-3 font-medium text-sm rounded-xl transition-all duration-200 relative ${
										activeTab === 'chatRequests'
											? 'bg-primary text-white shadow-soft'
											: 'text-slate-600 hover:text-primary hover:bg-primary-50'
									}`}
								>
									💬 Chat Requests
									{donorChatRequests.length > 0 && (
										<span className="ml-2 px-2 py-0.5 text-xs bg-white text-primary rounded-full font-bold">
											{donorChatRequests.length}
										</span>
									)}
								</button>
							)}
						</div>
					</div>
				</div>
			{/* Donor Registration Form - Show only when 'donors' tab is active */}
			{activeTab === 'donors' && (
				<>
					{isEditing && (
						<div className="card mb-6 bg-primary-50 border-2 border-primary-200">
							<div className="flex items-center gap-3">
								<span className="text-2xl">✅</span>
								<p className="text-primary-700 font-medium">You already have a donor registration. You can update your details below.</p>
							</div>
						</div>
					)}

					<form onSubmit={handleSubmit} className="card space-y-6">
						{error && (
							<div className="bg-red-50 border-2 border-red-200 text-red-700 px-5 py-4 rounded-2xl">
								<div className="flex items-center gap-2">
									<span className="text-xl">❌</span>
									<span className="font-medium">{error}</span>
								</div>
							</div>
						)}

				{/* Basic info */}
				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<div>
						<label className="block text-sm font-semibold text-slate-700 mb-2">👤 Name</label>
						<input name="username" value={formData.username} onChange={handleChange} required className="input-field" />
					</div>
					<div>
						<label className="block text-sm font-semibold text-slate-700 mb-2">🎂 Age</label>
						<input type="number" name="age" value={formData.age} onChange={handleChange} min="18" max="65" required className="input-field" />
					</div>
					<div>
						<label className="block text-sm font-semibold text-slate-700 mb-2">🩸 Blood Group</label>
						<select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange} required className="input-field">
							<option value="">Select</option>
							<option value="A+">A+</option>
							<option value="A-">A-</option>
							<option value="B+">B+</option>
							<option value="B-">B-</option>
							<option value="AB+">AB+</option>
							<option value="AB-">AB-</option>
							<option value="O+">O+</option>
							<option value="O-">O-</option>
							<option value="Bombay">Bombay</option>
						</select>
					</div>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Gender</label>
						<select name="gender" value={formData.gender} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none">
							<option value="">Select</option>
							<option value="male">Male</option>
							<option value="female">Female</option>
							<option value="other">Other</option>
						</select>
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Height (cm)</label>
						<input type="number" name="height" value={formData.height} onChange={handleChange} min="50" max="300" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Weight (kg)</label>
						<input type="number" name="weight" value={formData.weight} onChange={handleChange} min="45" max="200" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
					</div>
				</div>

				<div>
					<label className="block text-sm font-medium text-slate-700 mb-2">Address</label>
					<textarea name="address" value={formData.address} onChange={handleChange} rows="2" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none" />
				</div>

				{/* Health quick checks */}
				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Allergy</label>
						<select name="allergy" value={formData.allergy} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
							<option value="unknown">Unknown</option>
						</select>
					</div>
					{formData.allergy === 'yes' && (
						<div>
							<label className="block text-sm font-medium text-slate-700 mb-2">Allergy Details</label>
							<input name="allergyDetails" value={formData.allergyDetails} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
						</div>
					)}
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Hormonal Imbalance</label>
						<select name="hormonalImbalance" value={formData.hormonalImbalance} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Last Donation Date</label>
						<input type="date" name="lastDonationDate" value={formData.lastDonationDate} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Recent Infection/Fever</label>
						<select name="recentInfectionOrFever" value={formData.recentInfectionOrFever} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Antibiotics in last 48h</label>
						<select name="antibioticsLast48h" value={formData.antibioticsLast48h} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Dog Bites in Past One Year</label>
						<select name="dogBites1Year" value={formData.dogBites1Year} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Blood Transfusion in Past One Year</label>
						<select name="bloodTransfusion1Year" value={formData.bloodTransfusion1Year} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Slept at least 6 hours</label>
						<select name="slept6h" value={formData.slept6h} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Tattoo/Piercing in last 6 months</label>
						<select name="tattooOrPiercing6m" value={formData.tattooOrPiercing6m} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Alcohol in last 24h</label>
						<select name="alcohol24h" value={formData.alcohol24h} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Slept at least 6 hours</label>
						<select name="slept6h" value={formData.slept6h} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Ate in last 4 hours</label>
						<select name="eatenLast4h" value={formData.eatenLast4h} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Vaccinated in last 14 days</label>
						<select name="vaccinated14d" value={formData.vaccinated14d} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
				</div>

				{formData.gender === 'female' && (
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Pregnancy/Lactation</label>
						<select name="pregnancyOrLactating" value={formData.pregnancyOrLactating} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes (Pregnant or Lactating)</option>
							<option value="no">No</option>
						</select>
					</div>
				)}

				<div>
					<label className="block text-sm font-medium text-slate-700 mb-2">Hemoglobin (if known)</label>
					<input name="hemoglobinKnown" value={formData.hemoglobinKnown} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
				</div>

				<div className="flex items-start gap-2">
					<input id="consent" type="checkbox" name="consent" checked={formData.consent} onChange={handleChange} className="mt-1 w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500" />
					<label htmlFor="consent" className="text-sm text-slate-700">I confirm that the above information is true and I consent to donate blood.</label>
				</div>

				<div className="pt-4">
					<button type="submit" disabled={submitting} className="btn-primary w-full md:w-auto py-3.5 text-base disabled:opacity-50 disabled:cursor-not-allowed">
						{submitting ? (isEditing ? '⏳ Updating...' : '⏳ Submitting...') : (isEditing ? '✅ Update Donor Details' : '🩸 Submit Donor Details')}
					</button>
				</div>
			</form>

			{/* Donors Grid */}
			<div className="mt-8">
				<div className="card mb-6">
					<div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
						<div className="flex items-center gap-3">
							<div className="text-2xl">👥</div>
							<h2 className="text-2xl font-display font-bold text-slate-800">All Donors</h2>
						</div>
						<div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
							{/* Blood Group Filter */}
							<div className="flex items-center gap-2">
								<label htmlFor="bloodGroupFilter" className="text-sm font-semibold text-slate-700 whitespace-nowrap">
									🩸 Filter:
								</label>
								<select
									id="bloodGroupFilter"
									value={bloodGroupFilter}
									onChange={(e) => setBloodGroupFilter(e.target.value)}
									className="input-field py-2 text-sm"
								>
									<option value="">All Blood Groups</option>
									{availableBloodGroups.map(group => (
										<option key={group} value={group}>{group}</option>
									))}
								</select>
								{bloodGroupFilter && (
									<button
										onClick={() => setBloodGroupFilter('')}
										className="btn-secondary px-3 py-2 text-sm"
									>
										Clear
									</button>
								)}
							</div>
							{/* Request Donor Button */}
							<button
								onClick={() => setIsRequestModalOpen(true)}
								className="btn-primary px-6 py-2 text-sm whitespace-nowrap"
							>
								🆘 Request Donor
							</button>
						</div>
					</div>
				</div>

				{/* Results count */}
				{bloodGroupFilter && (
					<div className="mb-6 card bg-primary-50 border-2 border-primary-200">
						<p className="text-sm font-medium text-primary-700">
							📊 Showing {filteredDonors.length} donor{filteredDonors.length !== 1 ? 's' : ''} with blood group <strong>{bloodGroupFilter}</strong>
						</p>
					</div>
				)}

				{/* Donor Cards Grid */}
				{filteredDonors.length === 0 ? (
					<div className="card text-center py-12">
						<div className="text-6xl mb-4">🩸</div>
						<p className="text-xl font-medium text-slate-600 mb-2">
							{bloodGroupFilter ? `No donors found with blood group ${bloodGroupFilter}` : 'No donors yet'}
						</p>
						<p className="text-slate-500">Be the first to register as a donor!</p>
					</div>
				) : (
					<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
						{filteredDonors.map((d) => (
							<div key={d.id} className="card hover:scale-[1.02] transition-all duration-300">
								<div className="flex items-start justify-between mb-4">
									<div className="flex items-center gap-3">
										<div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center shadow-soft">
											<span className="text-primary font-bold text-lg">
												{(d.username || 'A').charAt(0).toUpperCase()}
											</span>
										</div>
										<div>
											<h3 className="font-semibold text-lg text-slate-800">{d.username || 'Anonymous'}</h3>
											<p className="text-sm text-slate-500">Age: {d.age ?? '—'}</p>
										</div>
									</div>
									<div className="bg-red-50 border-2 border-red-200 px-4 py-2 rounded-xl">
										<span className="font-bold text-red-600 text-lg">{d.bloodGroup || '—'}</span>
									</div>
								</div>
								
								<div className="space-y-3 mb-4">
									<div className="flex items-start gap-2">
										<span className="text-lg">📍</span>
										<p className="text-sm text-slate-600 flex-1">{d.address || 'Address not provided'}</p>
									</div>
									{d.lastDonationDate && (
										<div className="flex items-center gap-2">
											<span className="text-lg">🕐</span>
											<p className="text-sm text-slate-600">Last Donation: {d.lastDonationDate}</p>
										</div>
									)}
									<div className="flex items-center gap-2">
										<span className="text-lg">✅</span>
										<span className={`text-xs px-3 py-1 rounded-full font-medium ${
											d.eligibilityNote?.startsWith('Review') 
												? 'bg-yellow-100 text-yellow-700' 
												: 'bg-primary-100 text-primary-700'
										}`}>
											{d.eligibilityNote || 'Eligible'}
										</span>
									</div>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
			</>
			)}

			{/* Chat Requests Tab - For Donors */}
			{activeTab === 'chatRequests' && existingDonorId && (
				<div className="bg-white rounded-lg shadow-md p-6">
					<h2 className="text-2xl font-semibold mb-4 text-slate-800">Chat Requests</h2>
					<p className="text-sm text-slate-600 mb-6">
						People are requesting blood that matches your blood group. Click "Reply" to start chatting with them.
					</p>
					
					{donorChatRequests.length === 0 ? (
						<div className="text-center py-12 text-slate-500">
							<p className="text-lg mb-2">No chat requests at the moment</p>
							<p className="text-sm">When someone requests blood matching your blood group, you'll see it here.</p>
						</div>
					) : (
						<div className="space-y-4">
							{donorChatRequests.map((request) => (
								<div
									key={request.id || request.requestId}
									className="border border-slate-200 rounded-lg p-5 hover:shadow-md transition-shadow bg-white"
								>
									<div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
										<div className="flex-1">
											<div className="flex items-center gap-3 mb-3">
												<span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-sm font-semibold">
													{request.bloodGroup || request.request?.bloodGroup}
												</span>
												<span className={`px-3 py-1 rounded-full text-xs font-medium ${
													(request.urgency || request.request?.urgency) === 'critical'
														? 'bg-red-100 text-red-700'
														: (request.urgency || request.request?.urgency) === 'urgent'
														? 'bg-orange-100 text-orange-700'
														: 'bg-blue-100 text-blue-700'
												}`}>
													{(request.urgency || request.request?.urgency) || 'normal'}
												</span>
												{request.hasExistingChat && (
													<span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs">
														Chat Active
													</span>
												)}
											</div>
											
											<div className="space-y-2">
												<div className="flex items-start gap-2">
													<span className="text-sm font-medium text-slate-700">Patient:</span>
													<span className="text-sm text-slate-800">{request.patientName || request.request?.patientName || 'Not specified'}</span>
												</div>
												<div className="flex items-start gap-2">
													<span className="text-sm font-medium text-slate-700">Hospital:</span>
													<span className="text-sm text-slate-600">{request.hospitalName || request.request?.hospitalName || 'Not specified'}</span>
												</div>
												<div className="flex items-start gap-2">
													<span className="text-sm font-medium text-slate-700">Location:</span>
													<span className="text-sm text-slate-600">{request.location || request.request?.location || 'Not specified'}</span>
												</div>
												<div className="flex items-start gap-2">
													<span className="text-sm font-medium text-slate-700">Requested by:</span>
													<span className="text-sm text-slate-600">{request.requestedByUsername || request.request?.requestedByUsername || 'Anonymous'}</span>
												</div>
												{request.contactNumber && (
													<div className="flex items-start gap-2">
														<span className="text-sm font-medium text-slate-700">Contact:</span>
														<span className="text-sm text-slate-600">{request.contactNumber || request.request?.contactNumber}</span>
													</div>
												)}
												{request.additionalNotes && (
													<div className="mt-3 p-3 bg-slate-50 rounded-lg">
														<span className="text-sm font-medium text-slate-700 block mb-1">Additional Notes:</span>
														<span className="text-sm text-slate-600">{request.additionalNotes || request.request?.additionalNotes}</span>
													</div>
												)}
											</div>
										</div>
										
										<div className="flex flex-col gap-2 md:min-w-[150px]">
											<button
												onClick={() => {
													const requestToOpen = request.request || request;
													handleOpenChat(requestToOpen);
												}}
												className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
											>
												{request.hasExistingChat ? 'Continue Chat' : 'Reply'}
											</button>
											{request.hasExistingChat && (
												<button
													onClick={() => setActiveTab('requests')}
													className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors font-medium text-sm"
												>
													View All Requests
												</button>
											)}
										</div>
									</div>
								</div>
							))}
						</div>
					)}
				</div>
			)}

			{/* Active Chats Section (for both requesters and donors) - Show only when 'requests' tab is active */}
			{activeTab === 'requests' && activeChats.length > 0 && (
				<div className="mt-8 bg-white rounded-lg shadow-md p-6">
					<h2 className="text-xl font-semibold mb-4 text-slate-800">My Active Chats</h2>
					<div className="space-y-3">
						{activeChats.map((chat) => (
							<div
								key={chat.chatId}
								className="flex items-center justify-between p-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
							>
								<div className="flex-1">
									<div className="flex items-center gap-3 mb-2">
										<span className="font-semibold text-slate-800">
											Blood Group: <span className="text-red-600">{chat.request.bloodGroup}</span>
										</span>
										<span className="text-sm text-slate-500">
											• Chatting with: {chat.otherUserName}
										</span>
									</div>
									<div className="text-sm text-slate-600">
										{chat.isRequester ? 'You requested' : 'You are the donor'} • 
										{' '}{chat.request.patientName ? `Patient: ${chat.request.patientName}` : 'No patient name'}
										{chat.request.location && ` • ${chat.request.location}`}
									</div>
								</div>
								<button
									onClick={() => {
										// Open chat with the request
										handleOpenChat(chat.request);
									}}
									className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
								>
									Open Chat
								</button>
							</div>
						))}
					</div>
				</div>
			)}

			{/* Blood Requests Table - Show only when 'requests' tab is active */}
			{activeTab === 'requests' && (
				<div className="mt-8 bg-white rounded-lg shadow-md p-6 overflow-x-auto">
					<h2 className="text-xl font-semibold mb-4 text-slate-800">Blood Requests</h2>
				<table className="min-w-full">
					<thead className="bg-slate-50">
						<tr>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Blood Group</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Patient Name</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Hospital</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Location</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Urgency</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Requested By</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Contact</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Status</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Action</th>
						</tr>
					</thead>
					<tbody>
						{bloodRequests.length === 0 && (
							<tr>
								<td colSpan="9" className="text-center text-slate-500 px-3 py-6">
									No blood requests yet
								</td>
							</tr>
						)}
						{bloodRequests.map((request) => (
							<tr key={request.id} className="border-b last:border-b-0 hover:bg-slate-50">
								<td className="px-3 py-2 font-semibold text-red-600">{request.bloodGroup || '-'}</td>
								<td className="px-3 py-2 text-slate-800">{request.patientName || '-'}</td>
								<td className="px-3 py-2 text-sm text-slate-600">{request.hospitalName || '-'}</td>
								<td className="px-3 py-2 text-sm text-slate-600">{request.location || '-'}</td>
								<td className="px-3 py-2">
									<span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
										request.urgency === 'critical' 
											? 'bg-red-100 text-red-700' 
											: request.urgency === 'urgent'
											? 'bg-orange-100 text-orange-700'
											: 'bg-blue-100 text-blue-700'
									}`}>
										{request.urgency || 'normal'}
									</span>
								</td>
								<td className="px-3 py-2 text-sm text-slate-600">{request.requestedByUsername || 'Anonymous'}</td>
								<td className="px-3 py-2 text-sm text-slate-600">{request.contactNumber || '-'}</td>
								<td className="px-3 py-2">
									<span className={`inline-block px-2 py-1 rounded text-xs ${
										request.status === 'fulfilled' 
											? 'bg-green-100 text-green-700' 
											: 'bg-yellow-100 text-yellow-700'
									}`}>
										{request.status || 'pending'}
									</span>
								</td>
								<td className="px-3 py-2">
									<button
										onClick={() => handleOpenChat(request)}
										className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors"
									>
										Chat
									</button>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			)}

			{/* Chat Modal */}
			{isChatOpen && selectedRequestForChat && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
					<div className="bg-white rounded-lg shadow-xl max-w-2xl w-full h-[80vh] flex flex-col">
						<div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center">
							<div>
								<h2 className="text-xl font-semibold text-slate-700">
									{selectedRequestForChat.requestedBy === currentUser?.uid 
										? 'Chat with Donor' 
										: 'Chat with Requester'}
								</h2>
								<p className="text-sm text-slate-500 mt-1">
									Blood Group: <span className="font-semibold text-red-600">{selectedRequestForChat.bloodGroup}</span>
									{' • '}
									{selectedRequestForChat.requestedBy === currentUser?.uid 
										? 'Your request' 
										: `Requested by: ${selectedRequestForChat.requestedByUsername}`}
								</p>
								{selectedRequestForChat.requestedBy !== currentUser?.uid && (
									<p className="text-xs text-slate-400 mt-1">
										You can reply to this chat as a donor
									</p>
								)}
							</div>
							<button
								type="button"
								onClick={handleCloseChat}
								className="text-slate-400 hover:text-slate-600 transition-colors"
								aria-label="Close"
							>
								<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
								</svg>
							</button>
						</div>
						
						{/* Chat Messages */}
						<div 
							ref={chatMessagesRef}
							className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50"
						>
							{chatMessages.length === 0 ? (
								<div className="text-center text-slate-500 py-8">
									No messages yet. Start the conversation!
								</div>
							) : (
								chatMessages.map((message) => {
									const isCurrentUser = message.senderId === currentUser?.uid;
									return (
										<div
											key={message.id}
											className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}
										>
											<div
												className={`max-w-[70%] rounded-lg px-4 py-2 ${
													isCurrentUser
														? 'bg-blue-600 text-white'
														: 'bg-white text-slate-800 border border-slate-200'
												}`}
											>
												<div className="text-sm font-medium mb-1">
													{message.senderName}
												</div>
												<div className="text-sm">{message.text}</div>
												<div className={`text-xs mt-1 ${
													isCurrentUser ? 'text-blue-100' : 'text-slate-500'
												}`}>
													{formatTimestamp(message.timestamp)}
												</div>
											</div>
										</div>
									);
								})
							)}
						</div>

						{/* Chat Input */}
						<div className="sticky bottom-0 bg-white border-t border-slate-200 px-6 py-4">
							<form onSubmit={handleSendMessage} className="flex gap-2">
								<input
									type="text"
									value={chatInput}
									onChange={(e) => setChatInput(e.target.value)}
									placeholder="Type a message..."
									className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
								/>
								<button
									type="submit"
									disabled={!chatInput.trim()}
									className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
								>
									Send
								</button>
							</form>
						</div>
					</div>
				</div>
			)}

			{/* Request Donor Modal */}
			{isRequestModalOpen && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
					<div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
						<div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center">
							<h2 className="text-xl font-semibold text-slate-700">Request Blood Donor</h2>
							<button
								type="button"
								onClick={() => {
									setIsRequestModalOpen(false);
									setRequestData({
										bloodGroup: '',
										patientName: '',
										hospitalName: '',
										location: '',
										urgency: 'normal',
										contactNumber: '',
										additionalNotes: ''
									});
									setRequestSuccess(false);
									setError('');
								}}
								className="text-slate-400 hover:text-slate-600 transition-colors"
								aria-label="Close"
							>
								<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
								</svg>
							</button>
						</div>
						
						<div className="p-6">
							{requestSuccess && (
								<div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">
									Blood request submitted successfully! Donors will be notified.
								</div>
							)}

							{error && (
								<div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
									{error}
								</div>
							)}

							<form onSubmit={handleRequestSubmit} className="space-y-4">
								<div>
									<label htmlFor="requestBloodGroup" className="block text-sm font-medium text-slate-700 mb-2">
										Blood Group Required <span className="text-red-500">*</span>
									</label>
									<select
										id="requestBloodGroup"
										name="bloodGroup"
										value={requestData.bloodGroup}
										onChange={handleRequestChange}
										required
										className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
									>
										<option value="">Select Blood Group</option>
										<option value="A+">A+</option>
										<option value="A-">A-</option>
										<option value="B+">B+</option>
										<option value="B-">B-</option>
										<option value="AB+">AB+</option>
										<option value="AB-">AB-</option>
										<option value="O+">O+</option>
										<option value="O-">O-</option>
										<option value="Bombay">Bombay</option>
									</select>
								</div>

								<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
									<div>
										<label htmlFor="patientName" className="block text-sm font-medium text-slate-700 mb-2">
											Patient Name
										</label>
										<input
											type="text"
											id="patientName"
											name="patientName"
											value={requestData.patientName}
											onChange={handleRequestChange}
											placeholder="Enter patient name"
											className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
										/>
									</div>
									<div>
										<label htmlFor="urgency" className="block text-sm font-medium text-slate-700 mb-2">
											Urgency
										</label>
										<select
											id="urgency"
											name="urgency"
											value={requestData.urgency}
											onChange={handleRequestChange}
											className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
										>
											<option value="normal">Normal</option>
											<option value="urgent">Urgent</option>
											<option value="critical">Critical</option>
										</select>
									</div>
								</div>

								<div>
									<label htmlFor="hospitalName" className="block text-sm font-medium text-slate-700 mb-2">
										Hospital/Clinic Name
									</label>
									<input
										type="text"
										id="hospitalName"
										name="hospitalName"
										value={requestData.hospitalName}
										onChange={handleRequestChange}
										placeholder="Enter hospital or clinic name"
										className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
									/>
								</div>

								<div>
									<label htmlFor="requestLocation" className="block text-sm font-medium text-slate-700 mb-2">
										Location
									</label>
									<input
										type="text"
										id="requestLocation"
										name="location"
										value={requestData.location}
										onChange={handleRequestChange}
										placeholder="Enter location/address"
										className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
									/>
								</div>

								<div>
									<label htmlFor="contactNumber" className="block text-sm font-medium text-slate-700 mb-2">
										Contact Number
									</label>
									<input
										type="tel"
										id="contactNumber"
										name="contactNumber"
										value={requestData.contactNumber}
										onChange={handleRequestChange}
										placeholder="Enter contact number"
										className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
									/>
								</div>

								<div>
									<label htmlFor="additionalNotes" className="block text-sm font-medium text-slate-700 mb-2">
										Additional Notes
									</label>
									<textarea
										id="additionalNotes"
										name="additionalNotes"
										value={requestData.additionalNotes}
										onChange={handleRequestChange}
										placeholder="Any additional information or requirements"
										rows="3"
										className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
									/>
								</div>

								<div className="flex gap-3 pt-2">
									<button
										type="button"
										onClick={() => {
											setIsRequestModalOpen(false);
											setRequestData({
												bloodGroup: '',
												patientName: '',
												hospitalName: '',
												location: '',
												urgency: 'normal',
												contactNumber: '',
												additionalNotes: ''
											});
											setRequestSuccess(false);
											setError('');
										}}
										className="flex-1 bg-slate-200 text-slate-700 py-2 px-4 rounded-lg hover:bg-slate-300 transition-colors font-medium"
									>
										Cancel
									</button>
									<button
										type="submit"
										disabled={requestSubmitting}
										className="flex-1 bg-red-600 text-white py-2 px-4 rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
									>
										{requestSubmitting ? 'Submitting...' : 'Submit Request'}
									</button>
								</div>
							</form>
						</div>
					</div>
				</div>
			)}
			</div>
		</div>
	);
}


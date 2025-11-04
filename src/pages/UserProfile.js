import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';

export default function UserProfile() {
	const [formData, setFormData] = useState({
		username: '',
		age: '',
		gender: '',
		height: '',
		weight: '',
		address: '',
		bloodGroup: '',
		medicalHistory: {
			diabetes: false,
			asthma: false,
			anemia: false,
			bp: false,
			cholesterol: false,
			others: false
		},
		medicalHistoryTable: [],
		addictions: {
			smoking: false,
			drinking: false,
			drugs: false,
			others: false
		},
		allergy: '',
		allergyDetails: '',
		hormonalImbalance: '',
		presentIllness: {
			cold: false,
			fever: false,
			others: false
		},
		presentIllnessOthers: '',
		vaccinationsTable: [],
		medications: '',
		bloodDonationHistory: '',
		pregnancyLactating: '',
		vaccinations: '',
		dietaryPreference: ''
	});

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const [checking, setChecking] = useState(true);
	const navigate = useNavigate();

	useEffect(() => {
		// Check if user is authenticated and load profile
		let isMounted = true;
		let hasLoaded = false;
		
		const unsubscribe = onAuthStateChanged(auth, async (user) => {
			if (!isMounted || hasLoaded) return;
			
			if (!user) {
				// Not authenticated, redirect to auth
				navigate('/auth');
				setChecking(false);
				return;
			}
			
			hasLoaded = true;
			
			try {
				// Check if profile already exists
				const userProfileRef = doc(db, 'users', user.uid);
				const userProfileSnap = await getDoc(userProfileRef);
				
				if (!isMounted) return;
				
				if (userProfileSnap.exists()) {
					// Profile exists, pre-fill form with existing data
					const existingData = userProfileSnap.data();
					setFormData(prev => ({
						...prev,
						username: existingData.username || '',
						age: existingData.age ? String(existingData.age) : '',
						gender: existingData.gender || '',
						height: existingData.height ? String(existingData.height) : '',
						weight: existingData.weight ? String(existingData.weight) : '',
						address: existingData.address || '',
						bloodGroup: existingData.bloodGroup || '',
						medicalHistory: existingData.medicalHistory || prev.medicalHistory,
						medications: existingData.medications || '',
						bloodDonationHistory: existingData.bloodDonationHistory || '',
						pregnancyLactating: existingData.pregnancyLactating || '',
						vaccinations: existingData.vaccinations || '',
						dietaryPreference: existingData.dietaryPreference || '',
						medicalHistoryTable: existingData.medicalHistoryTable || [],
						addictions: existingData.addictions || prev.addictions,
						allergy: existingData.allergy || '',
						allergyDetails: existingData.allergyDetails || '',
						hormonalImbalance: existingData.hormonalImbalance || '',
						presentIllness: existingData.presentIllness || prev.presentIllness,
						presentIllnessOthers: existingData.presentIllnessOthers || '',
						vaccinationsTable: existingData.vaccinationsTable || []
					}));
				} else {
					// Pre-fill username from Google display name if available
					if (user.displayName) {
						setFormData(prev => ({
							...prev,
							username: user.displayName
						}));
					}
				}
			} catch (error) {
				console.error('Error loading profile:', error);
			} finally {
				if (isMounted) {
					setChecking(false);
				}
			}
		});

		return () => {
			isMounted = false;
			unsubscribe();
		};
	}, [navigate]);

	const handleChange = (e) => {
		const { name, value, checked } = e.target;
		
		if (name.startsWith('medicalHistory.')) {
			const field = name.split('.')[1];
			setFormData(prev => ({
				...prev,
				medicalHistory: {
					...prev.medicalHistory,
					[field]: checked
				}
			}));
		} else if (name.startsWith('addictions.')) {
			const field = name.split('.')[1];
			setFormData(prev => ({
				...prev,
				addictions: {
					...prev.addictions,
					[field]: checked
				}
			}));
		} else if (name.startsWith('presentIllness.')) {
			const field = name.split('.')[1];
			setFormData(prev => ({
				...prev,
				presentIllness: {
					...prev.presentIllness,
					[field]: checked
				}
			}));
		} else {
			setFormData(prev => ({
				...prev,
				[name]: value
			}));
		}
	};

	const addMedicalHistoryEntry = () => {
		setFormData(prev => ({
			...prev,
			medicalHistoryTable: [
				...prev.medicalHistoryTable,
				{ date: '', history: '' }
			]
		}));
	};

	const removeMedicalHistoryEntry = (index) => {
		setFormData(prev => ({
			...prev,
			medicalHistoryTable: prev.medicalHistoryTable.filter((_, i) => i !== index)
		}));
	};

	const updateMedicalHistoryEntry = (index, field, value) => {
		setFormData(prev => ({
			...prev,
			medicalHistoryTable: prev.medicalHistoryTable.map((entry, i) => 
				i === index ? { ...entry, [field]: value } : entry
			)
		}));
	};

	const addVaccinationEntry = () => {
		setFormData(prev => ({
			...prev,
			vaccinationsTable: [
				...prev.vaccinationsTable,
				{ date: '', vaccination: '' }
			]
		}));
	};

	const removeVaccinationEntry = (index) => {
		setFormData(prev => ({
			...prev,
			vaccinationsTable: prev.vaccinationsTable.filter((_, i) => i !== index)
		}));
	};

	const updateVaccinationEntry = (index, field, value) => {
		setFormData(prev => ({
			...prev,
			vaccinationsTable: prev.vaccinationsTable.map((entry, i) => 
				i === index ? { ...entry, [field]: value } : entry
			)
		}));
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		setError('');
		setLoading(true);

		// Validation
		if (!formData.username.trim()) {
			setError('Username is required');
			setLoading(false);
			return;
		}

		if (!formData.age || parseInt(formData.age) < 1 || parseInt(formData.age) > 150) {
			setError('Please enter a valid age');
			setLoading(false);
			return;
		}

		if (!formData.gender) {
			setError('Please select your gender');
			setLoading(false);
			return;
		}

		if (!formData.bloodGroup) {
			setError('Please select your blood group');
			setLoading(false);
			return;
		}

		if (!formData.dietaryPreference) {
			setError('Please select your dietary preference');
			setLoading(false);
			return;
		}

		try {
			const user = auth.currentUser;
			if (!user) {
				setError('You must be signed in to complete your profile');
				setLoading(false);
				navigate('/auth');
				return;
			}

			if (typeof navigator !== 'undefined' && !navigator.onLine) {
				setError('You appear to be offline. Please check your internet connection and try again.');
				setLoading(false);
				return;
			}

			// Save profile to Firestore
			const userProfileRef = doc(db, 'users', user.uid);
			await setDoc(userProfileRef, {
				...formData,
				age: parseInt(formData.age),
				height: formData.height ? parseFloat(formData.height) : null,
				weight: formData.weight ? parseFloat(formData.weight) : null,
				createdAt: new Date(),
				userId: user.uid,
				email: user.email
			}, { merge: true });

			// Update display name if provided (best-effort)
			try {
				if (formData.username.trim()) {
					const { updateProfile } = await import('firebase/auth');
					await updateProfile(user, { displayName: formData.username.trim() });
				}
			} catch (_) { /* ignore display name update errors */ }

			// Clear loading before navigating and allow Firestore to propagate
			setLoading(false);
			await new Promise(r => setTimeout(r, 200));
			navigate('/');
			return;
		} catch (error) {
			console.error('Error saving profile: ', error);
			setError(error?.message?.includes('offline') ? 'Network error: client appears offline. Please retry.' : 'Error saving profile. Please try again.');
		} finally {
			setLoading(false);
		}
	};

	if (checking) {
		return (
			<div className="p-6 max-w-4xl mx-auto">
				<div className="text-center py-12">
					<div className="text-slate-600">Loading...</div>
				</div>
			</div>
		);
	}

	return (
		<div className="p-6 max-w-4xl mx-auto">
			<h1 className="text-3xl font-bold mb-6 text-slate-800">Complete Your Profile</h1>
			<p className="text-slate-600 mb-6">Please provide your health information to get started.</p>

			<form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6 space-y-6">
				{error && (
					<div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
						{error}
					</div>
				)}

				{/* Basic Information */}
				<div className="space-y-4">
					<h2 className="text-xl font-semibold text-slate-700 border-b pb-2">Basic Information</h2>
					
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div>
							<label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-2">
								Username <span className="text-red-500">*</span>
							</label>
							<input
								type="text"
								id="username"
								name="username"
								value={formData.username}
								onChange={handleChange}
								required
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
								placeholder="Enter your username"
							/>
						</div>

						<div>
							<label htmlFor="age" className="block text-sm font-medium text-slate-700 mb-2">
								Age <span className="text-red-500">*</span>
							</label>
							<input
								type="number"
								id="age"
								name="age"
								value={formData.age}
								onChange={handleChange}
								required
								min="1"
								max="150"
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
								placeholder="Enter your age"
							/>
						</div>

						<div>
							<label htmlFor="gender" className="block text-sm font-medium text-slate-700 mb-2">
								Gender <span className="text-red-500">*</span>
							</label>
							<select
								id="gender"
								name="gender"
								value={formData.gender}
								onChange={handleChange}
								required
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
							>
								<option value="">Select gender</option>
								<option value="male">Male</option>
								<option value="female">Female</option>
								<option value="other">Other</option>
								<option value="prefer-not-to-say">Prefer not to say</option>
							</select>
						</div>

						<div>
							<label htmlFor="bloodGroup" className="block text-sm font-medium text-slate-700 mb-2">
								Blood Group <span className="text-red-500">*</span>
							</label>
							<select
								id="bloodGroup"
								name="bloodGroup"
								value={formData.bloodGroup}
								onChange={handleChange}
								required
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
							>
								<option value="">Select blood group</option>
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

						<div>
							<label htmlFor="height" className="block text-sm font-medium text-slate-700 mb-2">
								Height (cm)
							</label>
							<input
								type="number"
								id="height"
								name="height"
								value={formData.height}
								onChange={handleChange}
								min="50"
								max="300"
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
								placeholder="Height in cm"
							/>
						</div>

						<div>
							<label htmlFor="weight" className="block text-sm font-medium text-slate-700 mb-2">
								Weight (kg)
							</label>
							<input
								type="number"
								id="weight"
								name="weight"
								value={formData.weight}
								onChange={handleChange}
								min="1"
								max="500"
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
								placeholder="Weight in kg"
							/>
						</div>
					</div>

					<div>
						<label htmlFor="address" className="block text-sm font-medium text-slate-700 mb-2">
							Address
						</label>
						<textarea
							id="address"
							name="address"
							value={formData.address}
							onChange={handleChange}
							rows="3"
							className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
							placeholder="Enter your address"
						/>
					</div>
				</div>

				{/* Medical History Checkboxes */}
				<div className="space-y-4">
					<h2 className="text-xl font-semibold text-slate-700 border-b pb-2">Medical History</h2>
					
					<div className="grid grid-cols-2 md:grid-cols-3 gap-4">
						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="medicalHistory.diabetes"
								checked={formData.medicalHistory.diabetes}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Diabetes</span>
						</label>

						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="medicalHistory.asthma"
								checked={formData.medicalHistory.asthma}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Asthma</span>
						</label>

						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="medicalHistory.anemia"
								checked={formData.medicalHistory.anemia}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Anemia</span>
						</label>

						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="medicalHistory.bp"
								checked={formData.medicalHistory.bp}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Blood Pressure</span>
						</label>

						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="medicalHistory.cholesterol"
								checked={formData.medicalHistory.cholesterol}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Cholesterol</span>
						</label>

						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="medicalHistory.others"
								checked={formData.medicalHistory.others}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Others</span>
						</label>
					</div>

					{/* Medical History Table */}
					<div className="mt-4">
						<h3 className="text-lg font-medium text-slate-700 mb-3">Detailed Medical History</h3>
						<div className="overflow-x-auto">
							<table className="min-w-full border border-slate-300 rounded-lg">
								<thead className="bg-slate-50">
									<tr>
										<th className="px-4 py-2 text-left text-sm font-medium text-slate-700 border-b">Date</th>
										<th className="px-4 py-2 text-left text-sm font-medium text-slate-700 border-b">History</th>
										<th className="px-4 py-2 text-center text-sm font-medium text-slate-700 border-b">Action</th>
									</tr>
								</thead>
								<tbody>
									{formData.medicalHistoryTable.map((entry, index) => (
										<tr key={index} className="border-b">
											<td className="px-4 py-2">
												<input
													type="date"
													value={entry.date}
													onChange={(e) => updateMedicalHistoryEntry(index, 'date', e.target.value)}
													className="w-full px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
												/>
											</td>
											<td className="px-4 py-2">
												<input
													type="text"
													value={entry.history}
													onChange={(e) => updateMedicalHistoryEntry(index, 'history', e.target.value)}
													className="w-full px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
													placeholder="Enter medical history"
												/>
											</td>
											<td className="px-4 py-2 text-center">
												<button
													type="button"
													onClick={() => removeMedicalHistoryEntry(index)}
													className="text-red-600 hover:text-red-700 text-sm font-medium"
												>
													Remove
												</button>
											</td>
										</tr>
									))}
									{formData.medicalHistoryTable.length === 0 && (
										<tr>
											<td colSpan="3" className="px-4 py-4 text-center text-slate-500 text-sm">
												No entries yet. Click "Add Entry" to add medical history.
											</td>
										</tr>
									)}
								</tbody>
							</table>
						</div>
						<button
							type="button"
							onClick={addMedicalHistoryEntry}
							className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
						>
							+ Add Entry
						</button>
					</div>
				</div>

				{/* Addictions */}
				<div className="space-y-4">
					<h2 className="text-xl font-semibold text-slate-700 border-b pb-2">Addictions</h2>
					
					<div className="grid grid-cols-2 md:grid-cols-4 gap-4">
						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="addictions.smoking"
								checked={formData.addictions.smoking}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Smoking</span>
						</label>

						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="addictions.drinking"
								checked={formData.addictions.drinking}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Drinking</span>
						</label>

						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="addictions.drugs"
								checked={formData.addictions.drugs}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Drugs</span>
						</label>

						<label className="flex items-center space-x-2 cursor-pointer">
							<input
								type="checkbox"
								name="addictions.others"
								checked={formData.addictions.others}
								onChange={handleChange}
								className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
							/>
							<span className="text-sm text-slate-700">Others</span>
						</label>
					</div>
				</div>

				{/* Allergy, Hormonal Imbalance, Present Illness */}
				<div className="space-y-4">
					<h2 className="text-xl font-semibold text-slate-700 border-b pb-2">Health Status</h2>
					
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div>
							<label htmlFor="allergy" className="block text-sm font-medium text-slate-700 mb-2">
								Allergy
							</label>
							<select
								id="allergy"
								name="allergy"
								value={formData.allergy}
								onChange={handleChange}
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
							>
								<option value="">Select</option>
								<option value="yes">Yes</option>
								<option value="no">No</option>
								<option value="unknown">Unknown</option>
							</select>
							{formData.allergy === 'yes' && (
								<div className="mt-2">
									<label htmlFor="allergyDetails" className="block text-sm font-medium text-slate-700 mb-2">
										Allergy Details
									</label>
									<input
										type="text"
										id="allergyDetails"
										name="allergyDetails"
										value={formData.allergyDetails}
										onChange={handleChange}
										className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
										placeholder="Enter your allergies"
									/>
								</div>
							)}
						</div>

						<div>
							<label htmlFor="hormonalImbalance" className="block text-sm font-medium text-slate-700 mb-2">
								Hormonal Imbalance
							</label>
							<select
								id="hormonalImbalance"
								name="hormonalImbalance"
								value={formData.hormonalImbalance}
								onChange={handleChange}
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
							>
								<option value="">Select</option>
								<option value="yes">Yes</option>
								<option value="no">No</option>
							</select>
						</div>

						<div className="md:col-span-2">
							<label className="block text-sm font-medium text-slate-700 mb-2">
								Present Illness
							</label>
							<div className="space-y-2">
								<label className="flex items-center space-x-2 cursor-pointer">
									<input
										type="checkbox"
										name="presentIllness.cold"
										checked={formData.presentIllness.cold}
										onChange={handleChange}
										className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
									/>
									<span className="text-sm text-slate-700">Cold</span>
								</label>

								<label className="flex items-center space-x-2 cursor-pointer">
									<input
										type="checkbox"
										name="presentIllness.fever"
										checked={formData.presentIllness.fever}
										onChange={handleChange}
										className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
									/>
									<span className="text-sm text-slate-700">Fever</span>
								</label>

								<label className="flex items-center space-x-2 cursor-pointer">
									<input
										type="checkbox"
										name="presentIllness.others"
										checked={formData.presentIllness.others}
										onChange={handleChange}
										className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
									/>
									<span className="text-sm text-slate-700">Others</span>
								</label>

								{formData.presentIllness.others && (
									<div className="ml-6 mt-2">
										<input
											type="text"
											id="presentIllnessOthers"
											name="presentIllnessOthers"
											value={formData.presentIllnessOthers}
											onChange={handleChange}
											className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
											placeholder="Please specify other present illness"
										/>
									</div>
								)}
							</div>
						</div>
					</div>
				</div>

				{/* Medications */}
				<div className="space-y-4">
					<h2 className="text-xl font-semibold text-slate-700 border-b pb-2">Medications</h2>
					
					<div>
						<label htmlFor="medications" className="block text-sm font-medium text-slate-700 mb-2">
							Medications Taken
						</label>
						<textarea
							id="medications"
							name="medications"
							value={formData.medications}
							onChange={handleChange}
							rows="3"
							className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
							placeholder="List any medications you are currently taking"
						/>
					</div>
				</div>

				{/* Additional Information */}
				<div className="space-y-4">
					<h2 className="text-xl font-semibold text-slate-700 border-b pb-2">Additional Information</h2>
					
					<div>
						<label htmlFor="bloodDonationHistory" className="block text-sm font-medium text-slate-700 mb-2">
							Previous History of Blood Donation
						</label>
						<textarea
							id="bloodDonationHistory"
							name="bloodDonationHistory"
							value={formData.bloodDonationHistory}
							onChange={handleChange}
							rows="3"
							className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
							placeholder="Describe your blood donation history"
						/>
					</div>

					{formData.gender === 'female' && (
						<div>
							<label htmlFor="pregnancyLactating" className="block text-sm font-medium text-slate-700 mb-2">
								Pregnancy and Lactating Issues
							</label>
							<textarea
								id="pregnancyLactating"
								name="pregnancyLactating"
								value={formData.pregnancyLactating}
								onChange={handleChange}
								rows="3"
								className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
								placeholder="Provide information about pregnancy or lactating status"
							/>
						</div>
					)}

					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">
							Vaccinations
						</label>
						<div className="overflow-x-auto">
							<table className="min-w-full border border-slate-300 rounded-lg">
								<thead className="bg-slate-50">
									<tr>
										<th className="px-4 py-2 text-left text-sm font-medium text-slate-700 border-b">Date</th>
										<th className="px-4 py-2 text-left text-sm font-medium text-slate-700 border-b">Vaccination</th>
										<th className="px-4 py-2 text-center text-sm font-medium text-slate-700 border-b">Action</th>
									</tr>
								</thead>
								<tbody>
									{formData.vaccinationsTable.map((entry, index) => (
										<tr key={index} className="border-b">
											<td className="px-4 py-2">
												<input
													type="date"
													value={entry.date}
													onChange={(e) => updateVaccinationEntry(index, 'date', e.target.value)}
													className="w-full px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
												/>
											</td>
											<td className="px-4 py-2">
												<input
													type="text"
													value={entry.vaccination}
													onChange={(e) => updateVaccinationEntry(index, 'vaccination', e.target.value)}
													className="w-full px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
													placeholder="Enter vaccination name"
												/>
											</td>
											<td className="px-4 py-2 text-center">
												<button
													type="button"
													onClick={() => removeVaccinationEntry(index)}
													className="text-red-600 hover:text-red-700 text-sm font-medium"
												>
													Remove
												</button>
											</td>
										</tr>
									))}
									{formData.vaccinationsTable.length === 0 && (
										<tr>
											<td colSpan="3" className="px-4 py-4 text-center text-slate-500 text-sm">
												No entries yet. Click "Add Entry" to add vaccinations.
											</td>
										</tr>
									)}
								</tbody>
							</table>
						</div>
						<button
							type="button"
							onClick={addVaccinationEntry}
							className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
						>
							+ Add Entry
						</button>
					</div>

					<div>
						<label htmlFor="dietaryPreference" className="block text-sm font-medium text-slate-700 mb-2">
							Dietary Preference <span className="text-red-500">*</span>
						</label>
						<select
							id="dietaryPreference"
							name="dietaryPreference"
							value={formData.dietaryPreference}
							onChange={handleChange}
							required
							className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
						>
							<option value="">Select dietary preference</option>
							<option value="vegetarian">Vegetarian</option>
							<option value="non-vegetarian">Non-Vegetarian</option>
							<option value="vegan">Vegan</option>
							<option value="eggitarian">Eggitarian</option>
							<option value="pescatarian">Pescatarian</option>
						</select>
					</div>
				</div>

				<div className="pt-4">
					<button
						type="submit"
						disabled={loading}
						className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
					>
						{loading ? 'Saving...' : 'Save Profile'}
					</button>
				</div>
			</form>
		</div>
	);
}


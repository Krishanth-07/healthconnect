import React, { useEffect, useMemo, useState } from 'react';
import { db, auth } from '../firebase';
import {
	collection,
	addDoc,
	onSnapshot,
	query,
	orderBy,
	serverTimestamp,
	doc,
	getDoc
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';

export default function DonorBoard() {
	const [currentUser, setCurrentUser] = useState(null);
	const [loading, setLoading] = useState(true);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState('');
	const [donors, setDonors] = useState([]);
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
		pregnancyOrLactating: '', // yes/no/na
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
	}, []);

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
		if (formData.gender === 'female' && formData.pregnancyOrLactating === 'yes') issues.push('Pregnancy/Lactation');
		return issues.length ? `Review: ${issues.join(', ')}` : 'Likely eligible';
	}, [formData]);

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
			await addDoc(collection(db, 'donors'), {
				...formData,
				age: parseInt(formData.age, 10),
				height: formData.height ? parseFloat(formData.height) : null,
				weight: formData.weight ? parseFloat(formData.weight) : null,
				eligibilityNote: computedEligibility,
				userId: currentUser.uid,
				createdAt: serverTimestamp()
			});
			// Keep form but show success
			setError('');
			alert('Donor information submitted successfully');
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
			<div className="p-6"><div className="text-slate-600">Checking authentication...</div></div>
		);
	}

	return (
		<div className="p-6 max-w-6xl mx-auto">
			<h1 className="text-3xl font-bold mb-6 text-slate-800">Donor Registration</h1>

			<form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6 space-y-6">
				{error && (
					<div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">{error}</div>
				)}

				{/* Basic info */}
				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Name</label>
						<input name="username" value={formData.username} onChange={handleChange} required className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Age</label>
						<input type="number" name="age" value={formData.age} onChange={handleChange} min="18" max="65" required className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
					</div>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">Blood Group</label>
						<select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange} required className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none">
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
						<label className="block text-sm font-medium text-slate-700 mb-2">Travel in last 14 days</label>
						<select name="recentTravel14d" value={formData.recentTravel14d} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 rounded-lg">
							<option value="">Select</option>
							<option value="yes">Yes</option>
							<option value="no">No</option>
						</select>
					</div>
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
							<option value="yes">Yes</option>
							<option value="no">No</option>
							<option value="na">Not applicable</option>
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

				<div className="pt-2">
					<button type="submit" disabled={submitting} className="w-full md:w-auto bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed">
						{submitting ? 'Submitting...' : 'Submit Donor Details'}
					</button>
				</div>
			</form>

			{/* Donors table */}
			<div className="mt-8 bg-white rounded-lg shadow-md p-6 overflow-x-auto">
				<h2 className="text-xl font-semibold mb-4 text-slate-800">All Donors</h2>
				<table className="min-w-full">
					<thead className="bg-slate-50">
						<tr>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Name</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Blood Group</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Age</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Last Donation</th>
							<th className="text-left px-3 py-2 text-sm font-medium text-slate-700">Eligibility</th>
						</tr>
					</thead>
					<tbody>
						{donors.length === 0 && (
							<tr>
								<td colSpan="5" className="text-center text-slate-500 px-3 py-6">No donors yet</td>
							</tr>
						)}
						{donors.map((d) => (
							<tr key={d.id} className="border-b last:border-b-0">
								<td className="px-3 py-2 text-slate-800">{d.username || 'Anonymous'}</td>
								<td className="px-3 py-2">{d.bloodGroup || '-'}</td>
								<td className="px-3 py-2">{d.age ?? '-'}</td>
								<td className="px-3 py-2">{d.lastDonationDate || '-'}</td>
								<td className="px-3 py-2 text-sm"><span className="inline-block bg-slate-100 text-slate-700 px-2 py-1 rounded">{d.eligibilityNote || '—'}</span></td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}


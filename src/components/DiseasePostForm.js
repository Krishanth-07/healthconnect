import React, { useState } from 'react';
import { db, auth, storage } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

export default function DiseasePostForm({ isOpen, onClose }) {
	const [diseaseName, setDiseaseName] = useState('');
	const [description, setDescription] = useState('');
	const [location, setLocation] = useState(null);
	const [locationError, setLocationError] = useState('');
	const [isLoadingLocation, setIsLoadingLocation] = useState(false);
	const [medicalCertificate, setMedicalCertificate] = useState(null);
	const [certificateFileName, setCertificateFileName] = useState('');
	const [isUploadingCertificate, setIsUploadingCertificate] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [successMessage, setSuccessMessage] = useState('');
	const [error, setError] = useState('');

	// Reset form when modal closes
	const handleClose = () => {
		setDiseaseName('');
		setDescription('');
		setLocation(null);
		setLocationError('');
		setMedicalCertificate(null);
		setCertificateFileName('');
		setSuccessMessage('');
		setError('');
		onClose();
	};

	const getCurrentLocation = () => {
		if (!navigator.geolocation) {
			setLocationError('Geolocation is not supported by your browser');
			return;
		}

		setIsLoadingLocation(true);
		setLocationError('');
		
		navigator.geolocation.getCurrentPosition(
			(position) => {
				const { latitude, longitude } = position.coords;
				setLocation({
					latitude,
					longitude,
					accuracy: position.coords.accuracy || null
				});
				setIsLoadingLocation(false);
			},
			(error) => {
				let errorMessage = 'Failed to get location';
				switch (error.code) {
					case error.PERMISSION_DENIED:
						errorMessage = 'Location permission denied. Please enable location access.';
						break;
					case error.POSITION_UNAVAILABLE:
						errorMessage = 'Location information unavailable.';
						break;
					case error.TIMEOUT:
						errorMessage = 'Location request timed out.';
						break;
					default:
						errorMessage = 'An unknown error occurred while getting location.';
						break;
				}
				setLocationError(errorMessage);
				setIsLoadingLocation(false);
			},
			{
				enableHighAccuracy: true,
				timeout: 10000,
				maximumAge: 0
			}
		);
	};

	const handleFileChange = (e) => {
		const file = e.target.files[0];
		if (file) {
			// Validate file type (PDF, images)
			const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
			if (!allowedTypes.includes(file.type)) {
				setError('Please upload a PDF, JPG, PNG, or GIF file');
				return;
			}

			// Validate file size (max 10MB)
			const maxSize = 10 * 1024 * 1024; // 10MB
			if (file.size > maxSize) {
				setError('File size must be less than 10MB');
				return;
			}

			setMedicalCertificate(file);
			setCertificateFileName(file.name);
			setError('');
		}
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		setError('');
		setSuccessMessage('');

		// Validation
		if (!diseaseName.trim()) {
			setError('Please enter a disease name');
			return;
		}

		if (!description.trim()) {
			setError('Please enter a description');
			return;
		}

		if (!location) {
			setError('Please get your current location first');
			return;
		}

		if (!auth?.currentUser) {
			setError('Please sign in to submit a disease post');
			return;
		}

		try {
			setIsSubmitting(true);

			// Check if offline
			if (typeof navigator !== 'undefined' && !navigator.onLine) {
				setError('You appear to be offline. Please check your internet connection and try again.');
				setIsSubmitting(false);
				return;
			}

			if (!db) {
				setError('Database not available. Please try again later.');
				setIsSubmitting(false);
				return;
			}

			let certificateUrl = null;

			// Upload medical certificate if provided
			if (medicalCertificate && storage) {
				try {
					setIsUploadingCertificate(true);
					const timestamp = Date.now();
					const fileName = `${auth.currentUser.uid}_${timestamp}_${medicalCertificate.name}`;
					const storageRef = ref(storage, `medical-certificates/${fileName}`);
					
					await uploadBytes(storageRef, medicalCertificate);
					certificateUrl = await getDownloadURL(storageRef);
					setIsUploadingCertificate(false);
				} catch (uploadError) {
					console.error('Error uploading certificate:', uploadError);
					setIsUploadingCertificate(false);
					setError('Failed to upload medical certificate. Please try again.');
					setIsSubmitting(false);
					return;
				}
			}

			// Prepare data for Firestore
			const diseasePostData = {
				diseaseName: diseaseName.trim(),
				description: description.trim(),
				location: {
					latitude: location.latitude,
					longitude: location.longitude,
					accuracy: location.accuracy || null
				},
				userId: auth.currentUser.uid,
				username: auth.currentUser.displayName || auth.currentUser.email?.split('@')[0] || 'Anonymous',
				createdAt: serverTimestamp()
			};

			// Add certificate URL if uploaded
			if (certificateUrl) {
				diseasePostData.medicalCertificateUrl = certificateUrl;
				diseasePostData.certificateFileName = certificateFileName;
			}

			// Save to Firestore
			await addDoc(collection(db, 'diseasePosts'), diseasePostData);

			// Success - reset form and show success message
			setSuccessMessage('Disease post submitted successfully!');
			setError('');

			// Clear form and close modal after 2 seconds
			setTimeout(() => {
				handleClose();
			}, 2000);

		} catch (err) {
			console.error('Error submitting disease post:', err);
			let errorMsg = 'Failed to submit disease post. Please try again.';
			
			if (err?.code === 'permission-denied') {
				errorMsg = 'Permission denied. Please check your Firestore security rules.';
			} else if ((err?.message || '').toLowerCase().includes('offline')) {
				errorMsg = 'Network error: client appears offline. Please retry.';
			}
			
			setError(errorMsg);
		} finally {
			setIsSubmitting(false);
			setIsUploadingCertificate(false);
		}
	};

	if (!isOpen) return null;

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
			<div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
				<div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center">
					<h2 className="text-xl font-semibold text-slate-700">Report Disease</h2>
					<button
						type="button"
						onClick={handleClose}
						className="text-slate-400 hover:text-slate-600 transition-colors"
						aria-label="Close"
					>
						<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
						</svg>
					</button>
				</div>
				
				<div className="p-6">
			
			{successMessage && (
				<div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">
					{successMessage}
				</div>
			)}

			{error && (
				<div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
					{error}
				</div>
			)}

			<form onSubmit={handleSubmit} className="space-y-4">
				<div>
					<label htmlFor="diseaseName" className="block text-sm font-medium text-slate-700 mb-2">
						Disease Name <span className="text-red-500">*</span>
					</label>
					<input
						type="text"
						id="diseaseName"
						value={diseaseName}
						onChange={(e) => setDiseaseName(e.target.value)}
						placeholder="Enter disease name"
						className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
						required
					/>
				</div>

				<div>
					<label htmlFor="description" className="block text-sm font-medium text-slate-700 mb-2">
						Description <span className="text-red-500">*</span>
					</label>
					<textarea
						id="description"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						placeholder="Describe the disease symptoms, spread, or any relevant information"
						className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
						rows="4"
						required
					/>
				</div>

				<div>
					<label className="block text-sm font-medium text-slate-700 mb-2">
						Location <span className="text-red-500">*</span>
					</label>
					<div className="space-y-2">
						<button
							type="button"
							onClick={getCurrentLocation}
							disabled={isLoadingLocation}
							className="w-full md:w-auto px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
						>
							{isLoadingLocation ? 'Getting Location...' : 'Get Current Location'}
						</button>
						
						{location && (
							<div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
								<strong>Location captured:</strong>
								<br />
								Latitude: {location.latitude.toFixed(6)}
								<br />
								Longitude: {location.longitude.toFixed(6)}
								{location.accuracy && (
									<>
										<br />
										Accuracy: ±{Math.round(location.accuracy)}m
									</>
								)}
							</div>
						)}

						{locationError && (
							<div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
								{locationError}
							</div>
						)}
					</div>
				</div>

				<div>
					<label htmlFor="medicalCertificate" className="block text-sm font-medium text-slate-700 mb-2">
						Medical Certificate (optional)
					</label>
					<div className="space-y-2">
						<input
							type="file"
							id="medicalCertificate"
							onChange={handleFileChange}
							accept=".pdf,.jpg,.jpeg,.png,.gif"
							className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
						/>
						{certificateFileName && (
							<div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
								<strong>Selected file:</strong> {certificateFileName}
								<button
									type="button"
									onClick={() => {
										setMedicalCertificate(null);
										setCertificateFileName('');
										document.getElementById('medicalCertificate').value = '';
									}}
									className="ml-2 text-red-600 hover:text-red-700 underline"
								>
									Remove
								</button>
							</div>
						)}
						<p className="text-xs text-slate-500">Accepted formats: PDF, JPG, PNG, GIF (Max 10MB)</p>
					</div>
				</div>

				<div className="flex gap-3 pt-2">
					<button
						type="button"
						onClick={handleClose}
						className="flex-1 bg-slate-200 text-slate-700 py-2 px-4 rounded-lg hover:bg-slate-300 transition-colors font-medium"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={isSubmitting || !location || isUploadingCertificate}
						className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
					>
						{isUploadingCertificate ? 'Uploading Certificate...' : isSubmitting ? 'Submitting...' : 'Submit Disease Report'}
					</button>
				</div>
			</form>
				</div>
			</div>
		</div>
	);
}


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
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40 backdrop-blur-sm p-4">
			<div className="bg-white rounded-3xl shadow-soft-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
				<div className="sticky top-0 bg-white border-b-2 border-primary-100 px-6 py-5 flex justify-between items-center rounded-t-3xl">
					<div className="flex items-center gap-3">
						<div className="text-2xl">⚠️</div>
						<h2 className="text-2xl font-display font-bold text-slate-800">Report Disease</h2>
					</div>
					<button
						type="button"
						onClick={handleClose}
						className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full p-2 transition-all duration-200"
						aria-label="Close"
					>
						<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
						</svg>
					</button>
				</div>
				
				<div className="p-6">
					{successMessage && (
						<div className="mb-6 bg-primary-50 border-2 border-primary-200 text-primary-700 px-5 py-4 rounded-2xl">
							<div className="flex items-center gap-2">
								<span className="text-xl">✅</span>
								<span className="font-medium">{successMessage}</span>
							</div>
						</div>
					)}

					{error && (
						<div className="mb-6 bg-red-50 border-2 border-red-200 text-red-700 px-5 py-4 rounded-2xl">
							<div className="flex items-center gap-2">
								<span className="text-xl">❌</span>
								<span className="font-medium">{error}</span>
							</div>
						</div>
					)}

					<form onSubmit={handleSubmit} className="space-y-6">
						<div>
							<label htmlFor="diseaseName" className="block text-sm font-semibold text-slate-700 mb-3">
								🦠 Disease Name <span className="text-red-500">*</span>
							</label>
							<input
								type="text"
								id="diseaseName"
								value={diseaseName}
								onChange={(e) => setDiseaseName(e.target.value)}
								placeholder="e.g., Influenza, COVID-19, Dengue"
								className="input-field text-base py-3"
								required
							/>
						</div>

						<div>
							<label htmlFor="description" className="block text-sm font-semibold text-slate-700 mb-3">
								📝 Description <span className="text-red-500">*</span>
							</label>
							<textarea
								id="description"
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="Describe symptoms, spread, affected areas, or any relevant information..."
								className="input-field resize-none text-base py-3"
								rows="5"
								required
							/>
						</div>

						<div>
							<label className="block text-sm font-semibold text-slate-700 mb-3">
								📍 Location <span className="text-red-500">*</span>
							</label>
							<div className="space-y-3">
								<button
									type="button"
									onClick={getCurrentLocation}
									disabled={isLoadingLocation}
									className="w-full px-6 py-4 bg-accent text-white rounded-2xl hover:bg-accent-600 transition-all duration-200 font-semibold text-lg shadow-soft hover:shadow-soft-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
								>
									<span className="text-2xl">📍</span>
									{isLoadingLocation ? 'Getting Location...' : 'Detect Location'}
								</button>
						
								{location && (
									<div className="p-4 bg-primary-50 border-2 border-primary-200 rounded-2xl">
										<div className="flex items-start gap-3">
											<span className="text-2xl">✅</span>
											<div className="flex-1">
												<p className="font-semibold text-primary-700 mb-2">Location captured successfully!</p>
												<div className="text-sm text-primary-600 space-y-1">
													<p><strong>Latitude:</strong> {location.latitude.toFixed(6)}</p>
													<p><strong>Longitude:</strong> {location.longitude.toFixed(6)}</p>
													{location.accuracy && (
														<p><strong>Accuracy:</strong> ±{Math.round(location.accuracy)}m</p>
													)}
												</div>
											</div>
										</div>
									</div>
								)}

								{locationError && (
									<div className="p-4 bg-red-50 border-2 border-red-200 rounded-2xl">
										<div className="flex items-start gap-3">
											<span className="text-xl">⚠️</span>
											<p className="text-red-700 font-medium">{locationError}</p>
										</div>
									</div>
								)}
							</div>
						</div>

						<div>
							<label htmlFor="medicalCertificate" className="block text-sm font-semibold text-slate-700 mb-3">
								📄 Medical Certificate (optional)
							</label>
							<div className="space-y-3">
								<input
									type="file"
									id="medicalCertificate"
									onChange={handleFileChange}
									accept=".pdf,.jpg,.jpeg,.png,.gif"
									className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-300 focus:border-primary outline-none transition-all duration-200 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100 cursor-pointer"
								/>
								{certificateFileName && (
									<div className="p-4 bg-primary-50 border-2 border-primary-200 rounded-xl">
										<div className="flex items-center justify-between">
											<div className="flex items-center gap-2">
												<span className="text-lg">📎</span>
												<span className="text-sm font-medium text-primary-700">{certificateFileName}</span>
											</div>
											<button
												type="button"
												onClick={() => {
													setMedicalCertificate(null);
													setCertificateFileName('');
													document.getElementById('medicalCertificate').value = '';
												}}
												className="text-red-600 hover:text-red-700 hover:bg-red-50 px-3 py-1 rounded-lg text-sm font-medium transition-all duration-200"
											>
												Remove
											</button>
										</div>
									</div>
								)}
								<p className="text-xs text-slate-500">Accepted formats: PDF, JPG, PNG, GIF (Max 10MB)</p>
							</div>
						</div>

						<div className="flex gap-4 pt-4">
							<button
								type="button"
								onClick={handleClose}
								className="flex-1 btn-secondary py-3.5 text-base"
							>
								Cancel
							</button>
							<button
								type="submit"
								disabled={isSubmitting || !location || isUploadingCertificate}
								className="flex-1 btn-primary py-3.5 text-base disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{isUploadingCertificate ? '📤 Uploading Certificate...' : isSubmitting ? '⏳ Submitting...' : '✅ Submit Report'}
							</button>
						</div>
					</form>
				</div>
			</div>
		</div>
	);
}


import React, { useEffect, useState, useMemo } from 'react';
import { db } from '../firebase';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';

// Create a separate component for the map to avoid hook issues
function DiseaseMap({ locationGroups, center }) {
	const [MapComponents, setMapComponents] = useState(null);
	const [isClient, setIsClient] = useState(false);

	useEffect(() => {
		// Only run on client side
		if (typeof window !== 'undefined') {
			setIsClient(true);
			
			// Dynamically import react-leaflet to avoid SSR/hook issues
			Promise.all([
				import('react-leaflet'),
				import('leaflet')
			]).then(([leaflet, L]) => {
				// Fix for default marker icon in react-leaflet
				delete L.default.Icon.Default.prototype._getIconUrl;
				L.default.Icon.Default.mergeOptions({
					iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
					iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
					shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
				});
				
				setMapComponents({
					MapContainer: leaflet.MapContainer,
					TileLayer: leaflet.TileLayer,
					Circle: leaflet.Circle,
					CircleMarker: leaflet.CircleMarker,
					Popup: leaflet.Popup
				});
			}).catch((error) => {
				console.error('Error loading leaflet:', error);
			});
		}
	}, []);

	if (!isClient || !MapComponents) {
		return (
			<div className="flex items-center justify-center h-full text-slate-500">
				Loading map...
			</div>
		);
	}

	const { MapContainer, TileLayer, Circle, CircleMarker, Popup } = MapComponents;

	// Calculate color based on count (green to red gradient)
	const getColor = (count) => {
		if (count === 1) return '#22c55e'; // Green
		if (count === 2) return '#84cc16'; // Light green
		if (count === 3) return '#eab308'; // Yellow
		if (count === 4) return '#f59e0b'; // Orange
		if (count >= 5) return '#ef4444'; // Red
		return '#22c55e'; // Default green
	};

	// Calculate radius based on count (in meters for gradient effect)
	const getRadius = (count) => {
		// Larger radius for gradient effect - convert to meters
		// 1 degree latitude ≈ 111km, so we'll use meters for radius
		const baseRadius = 1000; // 1km base
		const additionalRadius = count * 500; // 500m per additional report
		return Math.min(baseRadius + additionalRadius, 5000); // Max 5km
	};

	// Calculate opacity based on count (for gradient effect)
	const getOpacity = (count) => {
		// Higher opacity for more reports
		const baseOpacity = 0.3;
		const additionalOpacity = Math.min(count * 0.15, 0.4);
		return Math.min(baseOpacity + additionalOpacity, 0.7);
	};

	return (
		<MapContainer
			center={center}
			zoom={5}
			style={{ height: '100%', width: '100%' }}
			scrollWheelZoom={true}
		>
			<TileLayer
				attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
				url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
			/>
			{locationGroups.map((group, index) => {
				const color = getColor(group.count);
				const radius = getRadius(group.count);
				const opacity = getOpacity(group.count);
				
				return (
					<React.Fragment key={`gradient-${group.lat}-${group.lng}-${index}`}>
						{/* Main gradient circle */}
						<Circle
							center={[group.lat, group.lng]}
							radius={radius}
							pathOptions={{
								fillColor: color,
								color: color,
								fillOpacity: opacity,
								weight: 0,
								opacity: 0
							}}
						>
							<Popup>
								<div className="p-2">
									<h3 className="font-semibold text-slate-800 mb-2">
										{group.count} Report{group.count > 1 ? 's' : ''}
									</h3>
									<div className="text-sm text-slate-600 mb-2">
										<strong>Location:</strong> {group.lat.toFixed(4)}, {group.lng.toFixed(4)}
									</div>
									<div className="text-sm text-slate-600 mb-2">
										<strong>Disease{group.diseases.size > 1 ? 's' : ''}:</strong>{' '}
										{Array.from(group.diseases).join(', ')}
									</div>
									<div className="text-xs text-slate-500 mt-2">
										{group.posts.slice(0, 3).map((post, idx) => (
											<div key={idx} className="mb-1">
												• {post.diseaseName || 'Unknown'} - {post.username || 'Anonymous'}
											</div>
										))}
										{group.posts.length > 3 && (
											<div>...and {group.posts.length - 3} more</div>
										)}
									</div>
								</div>
							</Popup>
						</Circle>
						{/* Inner circle for better gradient effect */}
						<Circle
							center={[group.lat, group.lng]}
							radius={radius * 0.6}
							pathOptions={{
								fillColor: color,
								color: color,
								fillOpacity: opacity * 1.5,
								weight: 0,
								opacity: 0
							}}
						/>
						{/* Center point marker */}
						<CircleMarker
							center={[group.lat, group.lng]}
							radius={4 + Math.min(group.count, 5)}
							pathOptions={{
								fillColor: color,
								color: '#fff',
								fillOpacity: 0.9,
								weight: 2
							}}
						/>
					</React.Fragment>
				);
			})}
		</MapContainer>
	);
}

export default function DiseaseHeatmap() {
	const [diseasePosts, setDiseasePosts] = useState([]);
	const [selectedDisease, setSelectedDisease] = useState('');
	const [loading, setLoading] = useState(true);

	// Fetch disease posts from Firestore
	useEffect(() => {
		if (!db) {
			console.warn('Firestore not available');
			setLoading(false);
			return;
		}

		const q = query(collection(db, 'diseasePosts'), orderBy('createdAt', 'desc'));
		
		const unsubscribe = onSnapshot(q, (snapshot) => {
			const posts = snapshot.docs.map(doc => ({
				id: doc.id,
				...doc.data()
			}));
			setDiseasePosts(posts);
			setLoading(false);
		}, (error) => {
			console.error('Error loading disease posts:', error);
			setLoading(false);
		});

		return () => unsubscribe();
	}, []);

	// Get unique disease names for filter
	const diseaseNames = useMemo(() => {
		const names = new Set();
		diseasePosts.forEach(post => {
			if (post.diseaseName && post.diseaseName.trim()) {
				names.add(post.diseaseName.trim());
			}
		});
		return Array.from(names).sort();
	}, [diseasePosts]);

	// Filter posts by selected disease
	const filteredPosts = useMemo(() => {
		if (!selectedDisease) {
			return diseasePosts;
		}
		return diseasePosts.filter(post => 
			post.diseaseName && post.diseaseName.trim().toLowerCase() === selectedDisease.toLowerCase()
		);
	}, [diseasePosts, selectedDisease]);

	// Group posts by location and count occurrences
	const locationGroups = useMemo(() => {
		const groups = new Map();
		
		filteredPosts.forEach(post => {
			if (post.location && post.location.latitude && post.location.longitude) {
				// Round coordinates to ~100m precision for grouping nearby locations
				const lat = Math.round(post.location.latitude * 1000) / 1000;
				const lng = Math.round(post.location.longitude * 1000) / 1000;
				const key = `${lat},${lng}`;
				
				if (!groups.has(key)) {
					groups.set(key, {
						lat,
						lng,
						count: 0,
						posts: [],
						diseases: new Set()
					});
				}
				
				const group = groups.get(key);
				group.count++;
				group.posts.push(post);
				if (post.diseaseName) {
					group.diseases.add(post.diseaseName);
				}
			}
		});
		
		return Array.from(groups.values());
	}, [filteredPosts]);

	// Calculate center of all markers for initial map view
	const center = useMemo(() => {
		if (locationGroups.length === 0) {
			return [20.5937, 78.9629]; // Default to India center
		}
		
		let sumLat = 0;
		let sumLng = 0;
		locationGroups.forEach(group => {
			sumLat += group.lat;
			sumLng += group.lng;
		});
		
		return [sumLat / locationGroups.length, sumLng / locationGroups.length];
	}, [locationGroups]);

	if (loading) {
		return (
			<div className="p-6">
				<div className="text-slate-600">Loading disease heatmap...</div>
			</div>
		);
	}

	return (
		<div className="p-6 max-w-7xl mx-auto">
			<div className="mb-6">
				<h1 className="text-3xl font-bold mb-4 text-slate-800">Disease Heatmap</h1>
				
				{/* Filter dropdown */}
				<div className="bg-white rounded-lg shadow-md p-4 mb-4">
					<label htmlFor="diseaseFilter" className="block text-sm font-medium text-slate-700 mb-2">
						Filter by Disease
					</label>
					<select
						id="diseaseFilter"
						value={selectedDisease}
						onChange={(e) => setSelectedDisease(e.target.value)}
						className="w-full md:w-auto px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
					>
						<option value="">All Diseases</option>
						{diseaseNames.map(name => (
							<option key={name} value={name}>{name}</option>
						))}
					</select>
					{selectedDisease && (
						<button
							onClick={() => setSelectedDisease('')}
							className="ml-2 px-3 py-1 text-sm bg-slate-200 text-slate-700 rounded hover:bg-slate-300 transition-colors"
						>
							Clear Filter
						</button>
					)}
				</div>

				{/* Legend */}
				<div className="bg-white rounded-lg shadow-md p-4 mb-4">
					<h3 className="text-sm font-semibold text-slate-700 mb-2">Severity Legend</h3>
					<div className="flex flex-wrap gap-4 text-xs">
						<div className="flex items-center gap-2">
							<div className="w-4 h-4 rounded-full bg-green-500"></div>
							<span>1 report</span>
						</div>
						<div className="flex items-center gap-2">
							<div className="w-4 h-4 rounded-full bg-lime-500"></div>
							<span>2 reports</span>
						</div>
						<div className="flex items-center gap-2">
							<div className="w-4 h-4 rounded-full bg-yellow-500"></div>
							<span>3 reports</span>
						</div>
						<div className="flex items-center gap-2">
							<div className="w-4 h-4 rounded-full bg-orange-500"></div>
							<span>4 reports</span>
						</div>
						<div className="flex items-center gap-2">
							<div className="w-4 h-4 rounded-full bg-red-500"></div>
							<span>5+ reports</span>
						</div>
					</div>
				</div>
			</div>

			{/* Map */}
			<div className="bg-white rounded-lg shadow-md overflow-hidden" style={{ height: '600px' }}>
				{locationGroups.length === 0 ? (
					<div className="flex items-center justify-center h-full text-slate-500">
						No disease reports found. {selectedDisease && `Try selecting a different disease or view all diseases.`}
					</div>
				) : (
					<DiseaseMap locationGroups={locationGroups} center={center} />
				)}
			</div>

			{/* Stats */}
			<div className="mt-4 bg-white rounded-lg shadow-md p-4">
				<div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
					<div>
						<span className="font-semibold text-slate-700">Total Reports: </span>
						<span className="text-slate-600">{filteredPosts.length}</span>
					</div>
					<div>
						<span className="font-semibold text-slate-700">Locations: </span>
						<span className="text-slate-600">{locationGroups.length}</span>
					</div>
					<div>
						<span className="font-semibold text-slate-700">Disease Types: </span>
						<span className="text-slate-600">{selectedDisease ? 1 : diseaseNames.length}</span>
					</div>
				</div>
			</div>
		</div>
	);
}


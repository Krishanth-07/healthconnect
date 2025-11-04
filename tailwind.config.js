module.exports = {
	content: [
		"./public/index.html",
		"./src/**/*.{js,jsx,ts,tsx}",
	],
	theme: {
		extend: {
			colors: {
				primary: {
					DEFAULT: '#4CAF50',
					50: '#E8F5E9',
					100: '#C8E6C9',
					200: '#A5D6A7',
					300: '#81C784',
					400: '#66BB6A',
					500: '#4CAF50',
					600: '#43A047',
					700: '#388E3C',
					800: '#2E7D32',
					900: '#1B5E20',
				},
				secondary: {
					DEFAULT: '#F0F8F5',
					dark: '#E0F0EA',
				},
				accent: {
					DEFAULT: '#1976D2',
					50: '#E3F2FD',
					100: '#BBDEFB',
					200: '#90CAF9',
					300: '#64B5F6',
					400: '#42A5F5',
					500: '#2196F3',
					600: '#1E88E5',
					700: '#1976D2',
					800: '#1565C0',
					900: '#0D47A1',
				},
			},
			fontFamily: {
				sans: ['Inter', 'Poppins', 'system-ui', 'sans-serif'],
				display: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
			},
			borderRadius: {
				'xl': '1rem',
				'2xl': '1.5rem',
				'3xl': '2rem',
			},
			boxShadow: {
				'soft': '0 2px 8px rgba(76, 175, 80, 0.1)',
				'soft-lg': '0 4px 16px rgba(76, 175, 80, 0.15)',
				'card': '0 2px 12px rgba(0, 0, 0, 0.08)',
				'card-hover': '0 4px 20px rgba(76, 175, 80, 0.2)',
			},
		},
	},
	plugins: [],
};



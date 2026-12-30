/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        day: {
          bg: '#FAFAFC',
          card: '#FFFFFF',
          primary: '#A78BFA', // Soft Lavender
          primaryText: '#6D28D9', // Accessible Purple for text on light backgrounds
          secondary: '#F9A8D4', // Baby Pink
          accent: '#A7F3D0', // Mint Green
          text: '#111827', // Near-Black Primary Text
          muted: '#4B5563', // Medium Gray for Secondary Info
          hover: '#8B5CF6' // Soft Purple
        },
        night: {
          bg: '#0F172A', // Dark Navy
          card: '#1E293B', // Slate
          primary: '#C4B5FD', // Soft Purple
          secondary: '#F472B6', // Pink
          accent: '#60A5FA', // Sky Blue
          text: '#F8FAFC', // Off White
          muted: '#CBD5E1', // Readable Slate for Secondary Info
          hover: '#A78BFA'
        }
      },
      fontFamily: {
        poppins: ['Poppins', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '20px',
        '3xl': '24px',
      },
      boxShadow: {
        'soft': '0 8px 30px rgba(0, 0, 0, 0.03)',
        'soft-lg': '0 10px 40px rgba(0, 0, 0, 0.05)',
      }
    },
  },
  plugins: [],
}

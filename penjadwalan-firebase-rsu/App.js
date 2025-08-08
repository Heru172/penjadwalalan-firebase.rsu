import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, collection, query, orderBy, addDoc } from 'firebase/firestore';

const App = () => {
  const [schedules, setSchedules] = useState([]);
  const [nama, setNama] = useState('');
  const [ruangan, setRuangan] = useState('Ruang Edelweiss');
  const [waktuMulai, setWaktuMulai] = useState('');
  const [waktuSelesai, setWaktuSelesai] = useState('');
  const [userId, setUserId] = useState(null);

  // Constants provided by the environment
  const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
  const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
  const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : '';
  
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);

  // Effect to initialize Firebase and authenticate
  useEffect(() => {
    if (Object.keys(firebaseConfig).length === 0) {
      console.error("Firebase config is missing.");
      return;
    }
    
    // Initialize Firebase
    const app = initializeApp(firebaseConfig);
    const firestore = getFirestore(app);
    const authInstance = getAuth(app);
    setDb(firestore);
    setAuth(authInstance);

    // Sign in the user
    const signIn = async () => {
      try {
        if (initialAuthToken) {
          await signInWithCustomToken(authInstance, initialAuthToken);
        } else {
          await signInAnonymously(authInstance);
        }
      } catch (error) {
        console.error("Error during authentication:", error);
      }
    };
    signIn();

    // Set up auth state listener
    const unsubscribeAuth = onAuthStateChanged(authInstance, (user) => {
      if (user) {
        setUserId(user.uid);
      } else {
        setUserId(null);
      }
    });

    return () => unsubscribeAuth();
  }, [firebaseConfig, initialAuthToken]);

  // Effect to listen for real-time schedule updates
  useEffect(() => {
    if (!db || !userId) {
      console.log('Firebase not initialized or user not authenticated. Skipping data listener.');
      return;
    }

    // Reference to the public 'schedules' collection
    const schedulesCollection = collection(db, `artifacts/${appId}/public/data/schedules`);
    // Create a query to get all schedules, ordered by start time
    const q = query(schedulesCollection);

    // Set up real-time listener using onSnapshot
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const newSchedules = [];
      querySnapshot.forEach((doc) => {
        newSchedules.push({ ...doc.data(), id: doc.id });
      });
      
      // Sort schedules by start time
      newSchedules.sort((a, b) => new Date(a.waktuMulai) - new Date(b.waktuMulai));
      setSchedules(newSchedules);
      
    }, (error) => {
      console.error("Error fetching schedules:", error);
    });

    // Cleanup the listener when the component unmounts
    return () => unsubscribe();
  }, [db, userId, appId]);

  // Function to format date and time for display
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return date.toLocaleDateString('id-ID', options);
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!db || !userId) {
      alert("Aplikasi sedang memuat, silakan coba lagi.");
      return;
    }

    // Simple validation for start and end times
    if (new Date(waktuSelesai) <= new Date(waktuMulai)) {
      alert("Waktu selesai harus lebih lambat dari waktu mulai.");
      return;
    }
    
    // Create a new schedule object
    const newSchedule = {
      nama,
      ruangan,
      waktuMulai,
      waktuSelesai,
      createdAt: new Date().toISOString(),
      userId,
    };

    try {
      // Add the new schedule to Firestore
      const schedulesCollection = collection(db, `artifacts/${appId}/public/data/schedules`);
      await addDoc(schedulesCollection, newSchedule);
      
      // Clear form inputs
      setNama('');
      setWaktuMulai('');
      setWaktuSelesai('');

      // Data is automatically re-rendered by the onSnapshot listener
    } catch (error) {
      console.error("Error adding schedule:", error);
      alert("Gagal menambahkan jadwal. Silakan coba lagi.");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-900 text-gray-200">
      <header className="bg-gray-800 text-white p-4 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between">
          <h1 className="text-2xl font-bold">Penjadwalan Ruang Rapat BLUD RSU Kota Banjar</h1>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 012-2h10a2 2 0 012 2v10a2 2 0 01-2 2H7a2 2 0 01-2-2V8z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12h2" />
          </svg>
        </div>
      </header>

      <main className="container mx-auto p-4 flex-grow grid grid-cols-1 md:grid-cols-2 gap-8 my-8">
        <div className="bg-gray-800 p-6 rounded-lg shadow-xl">
          <h2 className="text-xl font-semibold mb-4 text-white">Tambah Jadwal Baru</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="nama" className="block text-sm font-medium text-gray-400">Nama Pengguna</label>
              <input 
                type="text" id="nama" name="nama" required 
                value={nama} onChange={(e) => setNama(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-600 bg-gray-700 text-white shadow-sm focus:border-blue-500 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label htmlFor="ruangan" className="block text-sm font-medium text-gray-400">Pilih Ruang Rapat</label>
              <select 
                id="ruangan" name="ruangan" required 
                value={ruangan} onChange={(e) => setRuangan(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-600 bg-gray-700 text-white shadow-sm focus:border-blue-500 focus:ring-blue-500"
              >
                <option value="Ruang Edelweiss">Ruang Edelweiss</option>
                <option value="Ruang Zoom Cempaka">Ruang Zoom Cempaka</option>
                <option value="Ruang Aula Rawat Jalan">Ruang Aula Rawat Jalan</option>
              </select>
            </div>

            <div>
              <label htmlFor="waktu-mulai" className="block text-sm font-medium text-gray-400">Waktu Mulai Rapat</label>
              <input 
                type="datetime-local" id="waktu-mulai" name="waktu-mulai" required 
                value={waktuMulai} onChange={(e) => setWaktuMulai(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-600 bg-gray-700 text-white shadow-sm focus:border-blue-500 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="waktu-selesai" className="block text-sm font-medium text-gray-400">Waktu Selesai Rapat</label>
              <input 
                type="datetime-local" id="waktu-selesai" name="waktu-selesai" required 
                value={waktuSelesai} onChange={(e) => setWaktuSelesai(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-600 bg-gray-700 text-white shadow-sm focus:border-blue-500 focus:ring-blue-500"
              />
            </div>

            <button type="submit" className="w-full bg-blue-600 text-white font-semibold py-2 px-4 rounded-md shadow-md hover:bg-blue-700 transition-colors duration-300">
              Tambah Jadwal
            </button>
          </form>
        </div>

        <div className="bg-gray-800 p-6 rounded-lg shadow-xl">
          <h2 className="text-xl font-semibold mb-4 text-white">Jadwal yang Akan Datang</h2>
          <div className="space-y-4">
            {schedules.length === 0 ? (
              <p className="text-gray-400 text-center">Belum ada jadwal yang akan datang.</p>
            ) : (
              schedules.map((schedule) => (
                <div key={schedule.id} className="bg-gray-700 p-4 rounded-md shadow-sm">
                  <h3 className="font-bold text-lg mb-1">{schedule.ruangan}</h3>
                  <p className="text-sm"><strong>Pengguna:</strong> {schedule.nama}</p>
                  <p className="text-sm"><strong>Mulai:</strong> {formatDate(schedule.waktuMulai)}</p>
                  <p className="text-sm"><strong>Selesai:</strong> {formatDate(schedule.waktuSelesai)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      <footer className="bg-gray-800 text-white text-center p-4">
        ©Rsu.HTA2025 | ID Pengguna: {userId}
      </footer>
    </div>
  );
};

export default App;


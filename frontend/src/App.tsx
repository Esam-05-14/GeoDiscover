import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'; // 1. Add this import
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import MapExplorer from './pages/MapExplorer';
import MyCollections from './pages/MyCollections';
import CollectionDetail from './pages/CollectionDetails';

// 2. Create the client
const queryClient = new QueryClient(); 

export default function App() {
  return (
    // 3. Wrap your app in the provider
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login key="login" />} />
            <Route path="/register" element={<Login key="register" registering />} />
            <Route path="/" element={<Navigate to="/login" replace />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/map" element={<MapExplorer />} />
              <Route path='/collections' element={<MyCollections/>}/>
              <Route path='/collections/:id' element={<CollectionDetail/>}/>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
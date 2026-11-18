import { useEffect, useState } from 'react';
import axios from 'axios';
import API_BASE from '../config';

export function useThresholds() {
  const [thr, setThr] = useState(null);
  useEffect(() => {
    const token = sessionStorage.getItem('token');
    axios.get(`${API_BASE}/api/settings`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => setThr(r.data.detectionThresholds))
      .catch(() => setThr(null));
  }, []);
  return thr;
}

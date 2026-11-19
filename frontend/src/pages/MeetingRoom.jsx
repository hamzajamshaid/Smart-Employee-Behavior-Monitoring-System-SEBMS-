import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { QRCodeCanvas } from 'qrcode.react';
import API_BASE from '../config';
import { getPublicBase } from '../utils/publicUrl';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

const card = { background: '#fff', borderRadius: '10px', border: '1px solid #cfe0ea', padding: '16px', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' };
const videoStyle = { width: '100%', aspectRatio: '4 / 3', background: '#0c2340', borderRadius: '8px', objectFit: 'cover' };

export default function MeetingRoom() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const myRole = sessionStorage.getItem('role') || 'Customer';
  const peerRole = myRole === 'Employee' ? 'Customer' : 'Employee';
  const isEmployee = myRole === 'Employee';
  const token = sessionStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };
  const base = `${API_BASE}/api/meetings/${appointmentId}`;

  const localRef = useRef(null);
  const remoteRef = useRef(null);
  const pcRef = useRef(null);
  const streamRef = useRef(null);
  const pollRef = useRef(null);
  const presenceRef = useRef(null);
  const statusRef = useRef(null);

  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState('waiting');
  const [peerConnected, setPeerConnected] = useState(false);
  const [ended, setEnded] = useState(false);
  const [ending, setEnding] = useState(false);

  const stopMedia = () => {
    clearInterval(pollRef.current);
    clearInterval(presenceRef.current);
    pollRef.current = null;
    presenceRef.current = null;
    if (pcRef.current) { pcRef.current.close(); pcRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
  };

  useEffect(() => {
    let cancelled = false;
    let started = false;
    let lastId = 0;
    let pendingIce = [];

    const send = (kind, payload) =>
      axios.post(`${base}/signal`, { kind, payload }, { headers }).catch(() => {});

    const flushIce = async () => {
      const pc = pcRef.current;
      while (pendingIce.length && pc && pc.remoteDescription) {
        const c = pendingIce.shift();
        await pc.addIceCandidate(c).catch(() => {});
      }
    };

    const makePeer = () => {
      if (pcRef.current) pcRef.current.close();
      pendingIce = [];
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;
      streamRef.current.getTracks().forEach(t => pc.addTrack(t, streamRef.current));
      pc.onicecandidate = e => { if (e.candidate) send('ice', e.candidate.toJSON()); };
      pc.ontrack = e => {
        if (remoteRef.current) remoteRef.current.srcObject = e.streams[0];
        setPeerConnected(true);
      };
      pc.onconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        setConnection(pc.connectionState);
        if (pc.connectionState === 'connected') setPeerConnected(true);
      };
    };

    const startOffer = async () => {
      makePeer();
      const offer = await pcRef.current.createOffer();
      await pcRef.current.setLocalDescription(offer);
      send('offer', { type: offer.type, sdp: offer.sdp });
    };

    const handleSignal = async (s) => {
      const pc = pcRef.current;
      if (s.kind === 'presence') {
        // Customer announces presence; the employee starts the connection
        if (isEmployee && (!pc || ['failed', 'closed'].includes(pc.connectionState))) await startOffer();
      } else if (s.kind === 'offer') {
        makePeer();
        await pcRef.current.setRemoteDescription(s.payload);
        await flushIce();
        const answer = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(answer);
        send('answer', { type: answer.type, sdp: answer.sdp });
      } else if (s.kind === 'answer') {
        if (pc) { await pc.setRemoteDescription(s.payload); await flushIce(); }
      } else if (s.kind === 'ice') {
        if (pc && pc.remoteDescription) await pc.addIceCandidate(s.payload).catch(() => {});
        else pendingIce.push(s.payload);
      }
    };

    const poll = async () => {
      try {
        const res = await axios.get(`${base}/signals`, { headers, params: { after: lastId } });
        for (const s of res.data.signals) {
          lastId = s.id;
          await handleSignal(s);
        }
      } catch (err) {
        if (err.response && err.response.status === 409) {
          clearInterval(pollRef.current);
          pollRef.current = null;
          const msg = err.response.data.error || 'Meeting window has ended';
          if (!/ended/i.test(msg)) setError(msg);
        }
      }
    };

    const begin = async () => {
      started = true;
      try {
        streamRef.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch (err) {
        setError('Camera or microphone access was denied. The site must use HTTPS to allow it.');
        started = false;
        return;
      }
      if (cancelled) { stopMedia(); return; }
      if (localRef.current) localRef.current.srcObject = streamRef.current;
      pollRef.current = setInterval(poll, 1000);
      if (!isEmployee) {
        send('presence', {});
        presenceRef.current = setInterval(() => {
          const pc = pcRef.current;
          if (!pc || pc.connectionState !== 'connected') send('presence', {});
        }, 3000);
      }
    };

    const checkStatus = async () => {
      try {
        const res = await axios.get(`${base}/status`, { headers });
        if (cancelled) return;
        setStatus(res.data);
        if (res.data.ended) {
          stopMedia();
          setEnded(true);
          return;
        }
        if (res.data.can_join && !started) await begin();
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.error || 'Could not load this meeting');
      }
    };

    checkStatus();
    statusRef.current = setInterval(checkStatus, 5000);

    return () => {
      cancelled = true;
      clearInterval(statusRef.current);
      stopMedia();
    };
  }, [appointmentId, myRole, token]);

  const endMeeting = async () => {
    if (!window.confirm('End this meeting for both of you?')) return;
    setEnding(true);
    try {
      await axios.post(`${base}/end`, {}, { headers });
      stopMedia();
      setEnded(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not end the meeting');
    } finally {
      setEnding(false);
    }
  };

  const feedbackBase = getPublicBase();
  const feedbackUrl = feedbackBase ? `${feedbackBase}/feedback/appointment/${appointmentId}` : null;

  const endedPanel = (
    <div style={{ ...card, textAlign: 'center', padding: '32px' }}>
      <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#0c2340', margin: '0 0 8px 0' }}>Meeting ended</h2>
      {isEmployee ? (
        <p style={{ fontSize: '14px', color: '#666', margin: 0 }}>
          The customer will rate your service by scanning the code on their screen.
        </p>
      ) : status?.feedback_submitted ? (
        <p style={{ fontSize: '14px', color: '#10b981', fontWeight: '700', margin: 0 }}>
          Thank you. Your rating has been recorded.
        </p>
      ) : (
        <>
          <p style={{ fontSize: '14px', color: '#666', margin: '0 0 16px 0' }}>
            Scan this code with your phone to rate {status?.employee_name || 'your representative'}.
          </p>
          {feedbackUrl ? (
            <div style={{ display: 'inline-block', padding: '12px', background: '#fff', border: '1px solid #e8e8e8', borderRadius: '8px' }}>
              <QRCodeCanvas value={feedbackUrl} size={200} />
            </div>
          ) : (
            <p style={{ fontSize: '12px', color: '#b45309', margin: 0 }}>
              Public link not set. Start the app with the tunnel to show the rating code.
            </p>
          )}
        </>
      )}
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: '#f5f8fc', padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '800', color: '#0c2340', margin: 0 }}>Appointment meeting</h1>
          <p style={{ fontSize: '13px', color: '#666', margin: '4px 0 0 0' }}>
            {ended ? 'Ended' : `Connection: ${connection}`}
          </p>
        </div>
        {ended ? (
          <button
            onClick={() => navigate(isEmployee ? '/employee-appointments' : '/appointments')}
            style={{ padding: '10px 18px', background: '#0c2340', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}
          >
            Back to appointments
          </button>
        ) : (
          <button
            onClick={endMeeting}
            disabled={ending}
            style={{ padding: '10px 18px', background: '#991b1b', color: '#fff', border: 'none', borderRadius: '6px', cursor: ending ? 'not-allowed' : 'pointer', fontWeight: '600', fontSize: '13px', opacity: ending ? 0.6 : 1 }}
          >
            {ending ? 'Ending...' : 'End meeting'}
          </button>
        )}
      </div>

      {error && (
        <div style={{ ...card, borderLeft: '4px solid #ef4444', color: '#991b1b', marginBottom: '16px' }}>{error}</div>
      )}
      {!error && !ended && status && !status.can_join && (
        <div style={{ ...card, borderLeft: '4px solid #f59e0b', color: '#333', marginBottom: '16px' }}>{status.reason}</div>
      )}

      {ended ? endedPanel : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
          <div style={card}>
            <p style={{ fontSize: '13px', fontWeight: '700', color: '#0c2340', margin: '0 0 8px 0' }}>You ({myRole})</p>
            <video ref={localRef} autoPlay playsInline muted style={videoStyle} />
          </div>
          <div style={card}>
            <p style={{ fontSize: '13px', fontWeight: '700', color: '#0c2340', margin: '0 0 8px 0' }}>
              {peerRole}{status ? `: ${peerRole === 'Employee' ? status.employee_name : status.customer_name}` : ''}
            </p>
            <video ref={remoteRef} autoPlay playsInline style={videoStyle} />
            {!peerConnected && (
              <p style={{ fontSize: '12px', color: '#666', margin: '8px 0 0 0' }}>Waiting for the {peerRole.toLowerCase()} to join</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

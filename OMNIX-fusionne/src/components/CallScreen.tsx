'use client';
import { useEffect, useRef, useState } from 'react';
import { useCalls } from '@/lib/calls';
import { useI18n } from '@/lib/i18n';
import Avatar from './Avatar';
import Icon from './Icons';

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function CallScreen() {
  const { call, accept, decline, hangUp, toggleMute, toggleCamera, localStream, remoteStream, muted, cameraOff } = useCalls();
  const { t } = useI18n();
  const remoteRef = useRef<HTMLVideoElement>(null);
  const localRef = useRef<HTMLVideoElement>(null);
  const [secs, setSecs] = useState(0);

  useEffect(() => { if (remoteRef.current) remoteRef.current.srcObject = remoteStream; }, [remoteStream]);
  useEffect(() => { if (localRef.current) localRef.current.srcObject = localStream; }, [localStream]);
  useEffect(() => {
    if (call.phase === 'active') { const i = setInterval(() => setSecs((s) => s + 1), 1000); return () => clearInterval(i); }
    setSecs(0);
  }, [call.phase]);
  useEffect(() => { if (call.phase === 'ended') { const i = setTimeout(() => setSecs(-1), 2500); return () => clearTimeout(i); } }, [call.phase]);

  if (call.phase === 'idle') return null;
  const video = call.kind === 'video';
  const ringing = call.phase === 'calling';
  const incoming = call.phase === 'incoming';

  return (
    <div className="callscreen">
      {video && remoteStream ? (
        <video ref={remoteRef} autoPlay playsInline className="callremote" />
      ) : (
        <div className="callcenter">
          <Avatar user={{ firstName: call.peerName } as any} size={96} />
          <b>{call.peerName}</b>
          <small>{ringing ? t('calls.ringing') : incoming ? t('calls.incoming2', { name: call.peerName }) : call.phase === 'connecting' ? t('calls.connecting') : call.phase === 'active' ? fmt(Math.max(0, secs)) : (call.reason || '')}</small>
        </div>
      )}

      {video && localStream && (
        <video ref={localRef} autoPlay playsInline muted className="calllocal" style={{ opacity: cameraOff ? 0 : 1 }} />
      )}

      <div className="callbar">
        {incoming ? (
          <>
            <button className="callbtn accept" onClick={accept} aria-label={t('calls.accept')}><Icon n="phone" size={22} /></button>
            <button className="callbtn decline" onClick={decline} aria-label={t('calls.decline')}><Icon n="phoneOff" size={22} /></button>
          </>
        ) : (
          <>
            <button className={'callbtn' + (muted ? ' off' : '')} onClick={toggleMute} aria-label={t('calls.mute')}><Icon n="mic" size={22} />{muted && <i className="slash" />}</button>
            {video && <button className={'callbtn' + (cameraOff ? ' off' : '')} onClick={toggleCamera} aria-label={t('calls.camera')}><Icon n="camera" size={22} />{cameraOff && <i className="slash" />}</button>}
            {call.phase !== 'ended' && <button className="callbtn decline" onClick={hangUp} aria-label={t('calls.hangup')}><Icon n="phoneOff" size={22} /></button>}
          </>
        )}
      </div>
    </div>
  );
}

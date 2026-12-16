import React, { useState, useEffect, useCallback } from 'react';
import { initializeApp } from "firebase/app";
import { getFirestore, collection, onSnapshot, doc, setDoc, deleteDoc, updateDoc } from "firebase/firestore";
import { 
  Calendar, MapPin, Clock, Users, Car, Plus, Trash2, Edit2, 
  Check, Lock, Unlock, Copy, X, ShieldCheck, RotateCcw 
} from 'lucide-react';

// --- CONFIGURATION FIREBASE ---
const firebaseConfig = {
  apiKey: "AIzaSyDWD4HXUHIAmkaypE2lJ9cCNhdf5sYuh_M",
  authDomain: "uspv-cps.firebaseapp.com",
  projectId: "uspv-cps",
  storageBucket: "uspv-cps.firebasestorage.app",
  messagingSenderId: "1028806355451",
  appId: "1:1028806355451:web:22e13d5a92359563ef835e",
  measurementId: "G-LSJWBCEP40"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const BELT_OPTIONS = [
  "Blanche",
  "Blanche-Jaune",
  "Jaune",
  "Jaune-Orange",
  "Orange",
  "Orange-Verte",
  "Verte",
  "Vert-Bleue",
  "Bleue",
  "Bleu-Marron",
  "Marron",
  "Noire"
];

const DIAL_NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const hasOfferedSeats = (attendee) => {
  if (!attendee || attendee.status !== 'present') return false;
  return Boolean(attendee.offersSeats) || attendee.transport === 'driver' || (Number(attendee.seats) > 0);
};

export default function App() {
  const [activeTab, setActiveTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [roster, setRoster] = useState([]);

  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [adminPin] = useState('2026');
  const [showPinModal, setShowPinModal] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const [dialValue, setDialValue] = useState(0);
  const [enteredCode, setEnteredCode] = useState('');
  const [dialStatus, setDialStatus] = useState('idle');

  const [selectedEventForModal, setSelectedEventForModal] = useState(null);
  const [selectedJudokaForReg, setSelectedJudokaForReg] = useState('');
  const [customJudokaName, setCustomJudokaName] = useState('');
  const [regStatus, setRegStatus] = useState('present');
  const [regTransport, setRegTransport] = useState('autonomous');
  const [regOffersSeats, setRegOffersSeats] = useState(false);
  const [regSeats, setRegSeats] = useState(3);
  const [regComment, setRegComment] = useState('');
  const [editingAttendeeId, setEditingAttendeeId] = useState(null);

  const [newEvent, setNewEvent] = useState({ title: '', date: '', time: '', location: '', description: '' });
  const [editingEvent, setEditingEvent] = useState(null);

  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberBelt, setNewMemberBelt] = useState('Blanche');
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const [editingMemberId, setEditingMemberId] = useState(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberBelt, setEditMemberBelt] = useState('Blanche');

  useEffect(() => {
    const unsubscribeRoster = onSnapshot(collection(db, "roster"), (snapshot) => {
      const rosterData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      if (rosterData.length === 0) {
        const defaultRoster = [
          { id: 'r1', name: 'Lucas Martin', belt: 'Marron' },
          { id: 'r2', name: 'Thomas Bernard', belt: 'Bleue' },
          { id: 'r3', name: 'Sarah Petit', belt: 'Noire' }
        ];
        defaultRoster.forEach(async (m) => {
          await setDoc(doc(db, "roster", m.id), { name: m.name, belt: m.belt });
        });
      } else {
        setRoster(rosterData);
      }
    });

    const unsubscribeEvents = onSnapshot(collection(db, "events"), (snapshot) => {
      const eventsData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      if (eventsData.length === 0) {
        const now = Date.now();
        const defaultEvent = {
          id: 'cps-axone-2026',
          createdAt: now,
          title: 'CPS - Axone de Montbéliard',
          date: '2026-11-16',
          time: '18:30 - 20:30',
          location: 'Axone, Montbéliard',
          description: 'Entraînement interclub / CPS Judo.',
          attendees: []
        };
        setDoc(doc(db, "events", defaultEvent.id), defaultEvent);
      } else {
        setEvents(eventsData);
      }
    });

    return () => {
      unsubscribeRoster();
      unsubscribeEvents();
    };
  }, []);

  const resetDial = useCallback(() => {
    setEnteredCode('');
    setDialValue(0);
    setDialStatus('idle');
  }, []);

  useEffect(() => {
    if (showPinModal) {
      resetDial();
    }
  }, [showPinModal, resetDial]);

  const submitDigitToDial = useCallback((digitNum) => {
    if (dialStatus === 'error' || dialStatus === 'success') return;

    const cleanDigit = ((Number(digitNum) % 10) + 10) % 10;
    setDialValue(cleanDigit);

    setEnteredCode((prev) => {
      if (prev.length >= 4) return prev;
      const nextCode = prev + String(cleanDigit);

      if (nextCode.length === 4) {
        if (nextCode === adminPin) {
          setDialStatus('success');
          setTimeout(() => {
            setIsAdminUnlocked(true);
            setShowPinModal(false);
            resetDial();
            if (pendingAction) {
              pendingAction();
              setPendingAction(null);
            }
          }, 350);
        } else {
          setDialStatus('error');
          setTimeout(() => {
            resetDial();
          }, 650);
        }
      }
      return nextCode;
    });
  }, [adminPin, dialStatus, pendingAction, resetDial]);

  useEffect(() => {
    if (!showPinModal) return;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowPinModal(false);
        return;
      }
      if (e.key === 'Backspace') {
        setDialStatus('idle');
        setEnteredCode((prev) => prev.slice(0, -1));
        return;
      }
      if (!/^\d$/.test(e.key)) return;
      submitDigitToDial(+e.key);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPinModal, submitDigitToDial]);

  const requestAdminAccess = (action) => {
    if (isAdminUnlocked) {
      action();
    } else {
      setPendingAction(() => action);
      setShowPinModal(true);
    }
  };

  const handleOpenRegisterModal = (event, attendeeToEdit = null) => {
    setSelectedEventForModal(event);
    if (attendeeToEdit) {
      const offers = hasOfferedSeats(attendeeToEdit);
      setEditingAttendeeId(attendeeToEdit.id);
      setSelectedJudokaForReg(attendeeToEdit.name);
      setCustomJudokaName(attendeeToEdit.name);
      setRegStatus(attendeeToEdit.status || 'present');
      setRegTransport(offers ? 'autonomous' : (attendeeToEdit.transport === 'needed' ? 'needed' : 'autonomous'));
      setRegOffersSeats(offers);
      setRegSeats(Number(attendeeToEdit.seats) > 0 ? Number(attendeeToEdit.seats) : 3);
      setRegComment(attendeeToEdit.comment || '');
    } else {
      setEditingAttendeeId(null);
      setSelectedJudokaForReg('');
      setCustomJudokaName('');
      setRegStatus('present');
      setRegTransport('autonomous');
      setRegOffersSeats(false);
      setRegSeats(3);
      setRegComment('');
    }
  };

  const handleSelectAutonomousOnly = () => {
    setRegStatus('present');
    setRegTransport('autonomous');
    setRegOffersSeats(false);
    setRegSeats(0);
  };

  const handleSelectProposePlace = () => {
    setRegStatus('present');
    setRegTransport('autonomous');
    setRegOffersSeats(true);
    setRegSeats((prev) => (Number(prev) > 0 ? Number(prev) : 3));
  };

  const handleSelectTransportNeeded = () => {
    setRegStatus('present');
    setRegTransport('needed');
    setRegOffersSeats(false);
    setRegSeats(0);
  };

  const handleSaveRegistration = async (e) => {
    e.preventDefault();
    const exactName = (selectedJudokaForReg === 'AUTRE' ? customJudokaName : selectedJudokaForReg).trim();
    if (!exactName || !selectedEventForModal) return;

    const isPresent = regStatus === 'present';
    const finalTransport = isPresent ? (regOffersSeats ? 'autonomous' : regTransport) : null;
    const finalOffersSeats = isPresent && finalTransport === 'autonomous' ? Boolean(regOffersSeats) : false;
    const finalSeats = finalOffersSeats ? Math.max(1, Number(regSeats) || 1) : 0;

    const eventRef = doc(db, "events", selectedEventForModal.id);
    let newAttendees = [...(selectedEventForModal.attendees || [])];

    const attendeeData = {
      id: editingAttendeeId || Date.now().toString(),
      name: exactName,
      status: regStatus,
      transport: finalTransport,
      offersSeats: finalOffersSeats,
      seats: finalSeats,
      comment: regComment
    };

    const existingIndex = newAttendees.findIndex(
      a => a.name.toLowerCase() === exactName.toLowerCase() && a.id !== editingAttendeeId
    );
    if (existingIndex >= 0) {
      newAttendees[existingIndex] = attendeeData;
    } else if (editingAttendeeId) {
      newAttendees = newAttendees.map(a => (a.id === editingAttendeeId ? attendeeData : a));
    } else {
      newAttendees.push(attendeeData);
    }

    try {
      await updateDoc(eventRef, { attendees: newAttendees });
      setSelectedEventForModal(null);
    } catch (err) {
      alert("Erreur lors de l'enregistrement : " + err.message);
    }
  };

  const handleQuickStatusToggle = async (eventId, memberName, status, transport = 'autonomous', offersSeats = false, defaultSeats = 3) => {
    const targetEvent = events.find(ev => ev.id === eventId);
    if (!targetEvent) return;

    const eventRef = doc(db, "events", eventId);
    let newAttendees = [...(targetEvent.attendees || [])];
    const idx = newAttendees.findIndex(a => a.name.toLowerCase() === memberName.toLowerCase());

    const isPresent = status === 'present';
    const finalTransport = isPresent ? (offersSeats ? 'autonomous' : transport) : null;
    const finalOffersSeats = isPresent && finalTransport === 'autonomous' ? Boolean(offersSeats) : false;
    const seatsToSave = finalOffersSeats
      ? (idx >= 0 && Number(newAttendees[idx].seats) > 0 ? Number(newAttendees[idx].seats) : defaultSeats)
      : 0;

    const updatedItem = {
      ...(idx >= 0 ? newAttendees[idx] : { id: Date.now().toString(), comment: '' }),
      name: memberName,
      status,
      transport: finalTransport,
      offersSeats: finalOffersSeats,
      seats: seatsToSave
    };

    if (idx >= 0) {
      newAttendees[idx] = updatedItem;
    } else {
      newAttendees.push(updatedItem);
    }

    setEvents(prev => prev.map(ev => (ev.id === eventId ? { ...ev, attendees: newAttendees } : ev)));

    try {
      await updateDoc(eventRef, { attendees: newAttendees });
    } catch (err) {
      alert("Erreur lors de la mise à jour : " + err.message);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!newEvent.title || !newEvent.date) return;
    const now = Date.now();
    const newId = now.toString();
    const eventData = { id: newId, createdAt: now, ...newEvent, attendees: [] };
    await setDoc(doc(db, "events", newId), eventData);
    setNewEvent({ title: '', date: '', time: '', location: '', description: '' });
    setActiveTab('events');
  };

  const handleOpenEditEvent = (event) => {
    setEditingEvent({
      id: event.id,
      title: event.title || '',
      date: event.date || '',
      time: event.time || '',
      location: event.location || '',
      description: event.description || ''
    });
  };

  const handleSaveEditEvent = async (e) => {
    e.preventDefault();
    if (!editingEvent || !editingEvent.title || !editingEvent.date) return;

    const eventRef = doc(db, "events", editingEvent.id);
    await updateDoc(eventRef, {
      title: editingEvent.title,
      date: editingEvent.date,
      time: editingEvent.time,
      location: editingEvent.location,
      description: editingEvent.description || ''
    });

    setEditingEvent(null);
  };

  const handleDeleteEvent = async (eventId) => {
    if (confirm('Supprimer cet événement ?')) {
      await deleteDoc(doc(db, "events", eventId));
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    const exactMemberName = newMemberName.trim();
    if (!exactMemberName) return;
    const newId = Date.now().toString();
    await setDoc(doc(db, "roster", newId), { name: exactMemberName, belt: newMemberBelt });
    setNewMemberName('');
  };

  const handleStartEditMember = (member) => {
    setEditingMemberId(member.id);
    setEditMemberName(member.name);
    setEditMemberBelt(member.belt);
  };

  const handleCancelEditMember = () => {
    setEditingMemberId(null);
    setEditMemberName('');
    setEditMemberBelt('Blanche');
  };

  const handleSaveEditMember = async (memberId, oldName) => {
    const exactNewName = editMemberName.trim();
    if (!exactNewName) return;

    await updateDoc(doc(db, "roster", memberId), {
      name: exactNewName,
      belt: editMemberBelt
    });

    if (oldName && oldName !== exactNewName) {
      for (const ev of events) {
        const hasAttendee = (ev.attendees || []).some(a => a.name.toLowerCase() === oldName.toLowerCase());
        if (hasAttendee) {
          const updatedAttendees = ev.attendees.map(a =>
            a.name.toLowerCase() === oldName.toLowerCase() ? { ...a, name: exactNewName } : a
          );
          await updateDoc(doc(db, "events", ev.id), { attendees: updatedAttendees });
        }
      }
    }

    setEditingMemberId(null);
  };

  const handleDeleteMember = async (memberId) => {
    if (confirm('Retirer ce judoka de l\'effectif ?')) {
      await deleteDoc(doc(db, "roster", memberId));
    }
  };

  const generateWhatsAppText = (event) => {
    const presents = (event.attendees || []).filter(a => a.status === 'present');
    const absents = (event.attendees || []).filter(a => a.status === 'absent');
    const needed = presents.filter(a => a.transport === 'needed');
    const drivers = presents.filter(a => hasOfferedSeats(a));
    const totalSeats = drivers.reduce((acc, d) => acc + (Number(d.seats) || 0), 0);

    let text = `🥋 *USPV JUDO - ${event.title}*\n`;
    text += `📅 Date : ${event.date} (${event.time})\n`;
    text += `📍 Lieu : ${event.location}\n\n`;
    text += `✅ *Présents (${presents.length}) :*\n`;
    presents.forEach(p => {
      let trans = '🟢 (Autonome)';
      if (p.transport === 'needed') {
        trans = '🚗 (Demande transport)';
      } else if (hasOfferedSeats(p)) {
        const nb = Number(p.seats) || 1;
        trans = `🟢🚙 (Autonome + Propose ${nb} place${nb > 1 ? 's' : ''})`;
      }
      text += `- ${p.name} ${trans} ${p.comment ? '(' + p.comment + ')' : ''}\n`;
    });
    text += `\n❌ *Absents (${absents.length}) :*\n`;
    absents.forEach(a => { text += `- ${a.name}\n`; });
    text += `\n📊 *Bilan Covoiturage :*\n`;
    text += `- Demandes de transport : ${needed.length}\n`;
    text += `- Places disponibles : ${totalSeats}\n`;
    return text;
  };

  const copyToWhatsApp = (event) => {
    navigator.clipboard.writeText(generateWhatsAppText(event));
    setCopiedWhatsApp(true);
    setTimeout(() => setCopiedWhatsApp(false), 2500);
  };

  const getEventTimestamp = (ev) => {
    if (!ev?.date) return 0;
    const parsed = Date.parse(ev.date);
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  const sortedEvents = [...events].sort((a, b) => {
    const diff = getEventTimestamp(b) - getEventTimestamp(a);
    if (diff !== 0) return diff;
    return (b.createdAt || Number(b.id) || 0) - (a.createdAt || Number(a.id) || 0);
  });

  const dialRotationDeg = -dialValue * 36;

  return (
    <div translate="no" className="notranslate min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans">
      <header className="bg-slate-800 border-b border-slate-700 sticky top-0 z-30 shadow-md">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center space-x-3">
            <div className="bg-red-600 text-white p-2 rounded-xl font-bold flex items-center justify-center shadow-lg">🥋</div>
            <div>
              <h1 className="font-bold text-lg text-white leading-tight">USPV Judo - Ado/Adultes</h1>
              <p className="text-xs text-slate-400">Gestion des présences & transports</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setActiveTab('events')} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${activeTab === 'events' ? 'bg-red-600 text-white' : 'bg-slate-700 text-slate-300'}`}>Événements</button>
            <button onClick={() => requestAdminAccess(() => setActiveTab('roster'))} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${activeTab === 'roster' ? 'bg-red-600 text-white' : 'bg-slate-700 text-slate-300'}`}><Users className="w-4 h-4" /> Effectif</button>
            <button onClick={() => requestAdminAccess(() => setActiveTab('admin'))} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${activeTab === 'admin' ? 'bg-red-600 text-white' : 'bg-slate-700 text-slate-300'}`}><ShieldCheck className="w-4 h-4" /> Resp. Club</button>
            {isAdminUnlocked ? (
              <button onClick={() => setIsAdminUnlocked(false)} className="p-1.5 bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 rounded-lg"><Unlock className="w-4 h-4" /></button>
            ) : (
              <button onClick={() => setShowPinModal(true)} className="p-1.5 bg-slate-700 text-slate-400 hover:text-white rounded-lg"><Lock className="w-4 h-4" /></button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 flex-1 w-full">
        {activeTab === 'events' && (
          <div className="space-y-6">
            <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
              <h2 className="text-lg font-bold text-white">Prochains Sorties & CPS</h2>
              <p className="text-xs text-slate-400">Synchronisé en direct avec Firebase</p>
            </div>

            {sortedEvents.map(event => {
              const presents = (event.attendees || []).filter(a => a.status === 'present');
              const absents = (event.attendees || []).filter(a => a.status === 'absent');
              const needed = presents.filter(a => a.transport === 'needed');
              const drivers = presents.filter(a => hasOfferedSeats(a));
              const totalOfferedSeats = drivers.reduce((sum, d) => sum + (Number(d.seats) || 0), 0);

              return (
                <div key={event.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-5 shadow-lg space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700/60 pb-4">
                    <div>
                      <span className="bg-red-600/20 text-red-400 border border-red-500/30 text-xs px-2.5 py-1 rounded-full font-semibold uppercase">Sortie Club</span>
                      <h3 className="text-xl font-bold text-white mt-2">{event.title}</h3>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 mt-2">
                        <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-red-400" /> {event.date}</span>
                        <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-red-400" /> {event.time}</span>
                        <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-red-400" /> {event.location}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdminUnlocked && (
                        <>
                          <button onClick={() => copyToWhatsApp(event)} className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow">
                            {copiedWhatsApp ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copiedWhatsApp ? 'Copié !' : 'Récap WhatsApp'}
                          </button>
                          <button 
                            onClick={() => handleOpenEditEvent(event)} 
                            title="Modifier l'événement"
                            className="bg-slate-700 hover:bg-slate-600 text-slate-200 p-2 rounded-xl border border-slate-600 transition"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDeleteEvent(event.id)} 
                            title="Supprimer l'événement"
                            className="bg-red-600/20 hover:bg-red-600/30 text-red-400 p-2 rounded-xl transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <button onClick={() => handleOpenRegisterModal(event)} className="w-full bg-red-600 hover:bg-red-500 text-white font-semibold py-3 px-4 rounded-xl text-sm flex items-center justify-center gap-2 shadow-md">
                    <Plus className="w-4 h-4" /> Indiquer ma présence / covoiturage
                  </button>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="bg-slate-700/50 p-2.5 rounded-xl border border-slate-600/50">
                      <div className="text-lg font-bold text-emerald-400">{presents.length}</div>
                      <div className="text-[11px] text-slate-300">Présents</div>
                    </div>
                    <div className="bg-slate-700/50 p-2.5 rounded-xl border border-slate-600/50">
                      <div className="text-lg font-bold text-sky-400">{totalOfferedSeats}</div>
                      <div className="text-[11px] text-slate-300">Places offertes</div>
                    </div>
                    <div className="bg-slate-700/50 p-2.5 rounded-xl border border-slate-600/50">
                      <div className="text-lg font-bold text-amber-400">{needed.length}</div>
                      <div className="text-[11px] text-slate-300">Demandes transport</div>
                    </div>
                    <div className="bg-slate-700/50 p-2.5 rounded-xl border border-slate-600/50">
                      <div className="text-lg font-bold text-slate-400">{absents.length}</div>
                      <div className="text-[11px] text-slate-300">Absents</div>
                    </div>
                  </div>

                  <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700/50 space-y-3">
                    <h4 className="text-xs font-bold uppercase text-slate-400">Pointage rapide (Tatami)</h4>
                    <div className="space-y-2">
                      {roster.map(member => {
                        const existingReg = (event.attendees || []).find(a => a.name.toLowerCase() === member.name.toLowerCase());
                        const currentStatus = existingReg ? existingReg.status : 'pending';
                        const isAutonomous = currentStatus === 'present' && existingReg?.transport !== 'needed';
                        const offersSeats = hasOfferedSeats(existingReg);

                        return (
                          <div key={member.id} className="flex flex-col sm:flex-row sm:items-center justify-between bg-slate-800/80 px-3 py-2 rounded-lg border border-slate-700 gap-2">
                            <div className="flex items-center gap-2">
                              <span translate="no" className="notranslate font-medium text-sm text-white">{member.name}</span>
                              <span className="text-[10px] bg-slate-700 px-1.5 py-0.5 rounded text-slate-300">{member.belt}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                onClick={() => handleQuickStatusToggle(event.id, member.name, 'present', 'autonomous', false, 0)}
                                className={`text-xs px-2.5 py-1 rounded-md font-medium ${isAutonomous ? 'bg-emerald-600 text-white ring-1 ring-emerald-300' : 'bg-slate-700 text-slate-300'}`}
                              >
                                Autonome
                              </button>
                              <button
                                onClick={() => handleQuickStatusToggle(event.id, member.name, 'present', 'autonomous', true, 3)}
                                className={`text-xs px-2.5 py-1 rounded-md font-medium ${offersSeats ? 'bg-sky-600 text-white ring-1 ring-sky-300' : 'bg-slate-700 text-slate-300'}`}
                              >
                                🚙 Propose place
                              </button>
                              <button
                                onClick={() => handleQuickStatusToggle(event.id, member.name, 'present', 'needed', false, 0)}
                                className={`text-xs px-2.5 py-1 rounded-md font-medium ${currentStatus === 'present' && existingReg?.transport === 'needed' ? 'bg-amber-600 text-white' : 'bg-slate-700 text-slate-300'}`}
                              >
                                Demande transport
                              </button>
                              <button
                                onClick={() => handleQuickStatusToggle(event.id, member.name, 'absent', null, false, 0)}
                                className={`text-xs px-2.5 py-1 rounded-md font-medium ${currentStatus === 'absent' ? 'bg-red-600 text-white' : 'bg-slate-700 text-slate-300'}`}
                              >
                                Absent
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-bold uppercase text-slate-400">Réponses enregistrées ({(event.attendees || []).length})</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(event.attendees || []).map(attendee => {
                        const offersSeats = hasOfferedSeats(attendee);
                        let badgeStyle = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
                        let badgeText = '🟢 Déplacement autonome';

                        if (attendee.status === 'absent') {
                          badgeStyle = 'bg-red-500/20 text-red-300 border border-red-500/30';
                          badgeText = '❌ Absent(e)';
                        } else if (attendee.transport === 'needed') {
                          badgeStyle = 'bg-amber-500/20 text-amber-300 border border-amber-500/30';
                          badgeText = '🚗 Demande transport';
                        } else if (offersSeats) {
                          const nb = attendee.seats || 1;
                          badgeStyle = 'bg-sky-500/20 text-sky-300 border border-sky-500/30';
                          badgeText = `🟢 Autonome • 🚙 Propose ${nb} place${nb > 1 ? 's' : ''}`;
                        }

                        return (
                          <div key={attendee.id} className="bg-slate-900/60 p-3 rounded-xl border border-slate-700/60 flex justify-between items-start">
                            <div>
                              <div translate="no" className="notranslate font-semibold text-sm text-slate-200">{attendee.name}</div>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium mt-1 inline-block ${badgeStyle}`}>
                                {badgeText}
                              </span>
                              {attendee.comment && <p className="text-xs text-slate-400 mt-1 italic">"{attendee.comment}"</p>}
                            </div>
                            <button onClick={() => handleOpenRegisterModal(event, attendee)} title="Modifier (places, statut, commentaire)" className="text-slate-400 hover:text-white p-1">
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'roster' && (
          <div className="space-y-6">
            <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700 space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2"><Users className="w-5 h-5 text-red-500" /> Ajouter un judoka à l'effectif</h2>
              <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-3">
                <input 
                  type="text" 
                  placeholder="Nom et Prénom (ex: Troux Thays)" 
                  value={newMemberName} 
                  onChange={(e) => setNewMemberName(e.target.value)} 
                  autoCorrect="off" 
                  autoCapitalize="words" 
                  spellCheck="false" 
                  autoComplete="off"
                  className="notranslate flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" 
                />
                <select value={newMemberBelt} onChange={(e) => setNewMemberBelt(e.target.value)} className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500">
                  {BELT_OPTIONS.map(belt => (
                    <option key={belt} value={belt}>{belt}</option>
                  ))}
                </select>
                <button type="submit" className="bg-red-600 hover:bg-red-500 text-white font-semibold px-4 py-2 rounded-xl text-sm">Ajouter</button>
              </form>
            </div>

            <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700 space-y-3">
              <h3 className="font-bold text-sm text-slate-300">Liste actuelle ({roster.length})</h3>
              {roster.map(m => (
                <div key={m.id} className="flex flex-col sm:flex-row sm:justify-between sm:items-center bg-slate-900/60 px-4 py-3 rounded-xl border border-slate-700/60 gap-3">
                  {editingMemberId === m.id ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editMemberName}
                        onChange={(e) => setEditMemberName(e.target.value)}
                        autoCorrect="off"
                        autoCapitalize="words"
                        spellCheck="false"
                        autoComplete="off"
                        autoFocus
                        className="notranslate flex-1 bg-slate-800 border border-red-500 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
                      />
                      <select
                        value={editMemberBelt}
                        onChange={(e) => setEditMemberBelt(e.target.value)}
                        className="bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-red-500"
                      >
                        {BELT_OPTIONS.map(belt => (
                          <option key={belt} value={belt}>Ceinture {belt}</option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5 justify-end">
                        <button
                          onClick={() => handleSaveEditMember(m.id, m.name)}
                          title="Enregistrer"
                          className="bg-emerald-600 hover:bg-emerald-500 text-white p-2 rounded-lg transition"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={handleCancelEditMember}
                          title="Annuler"
                          className="bg-slate-700 hover:bg-slate-600 text-slate-300 p-2 rounded-lg transition"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center flex-wrap gap-2">
                        <span translate="no" className="notranslate font-semibold text-sm text-white">{m.name}</span>
                        <span className="text-xs bg-slate-800 px-2.5 py-0.5 rounded-md text-slate-300 border border-slate-700">Ceinture {m.belt}</span>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        <button
                          onClick={() => handleStartEditMember(m)}
                          title="Modifier le nom ou la ceinture"
                          className="text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 p-2 rounded-lg border border-slate-700 transition"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteMember(m.id)}
                          title="Supprimer ce judoka"
                          className="text-red-400 hover:text-red-300 bg-red-600/10 hover:bg-red-600/20 p-2 rounded-lg border border-red-500/20 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'admin' && (
          <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700 space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-red-500" /> Nouvel Événement Club</h2>
            <form onSubmit={handleCreateEvent} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" placeholder="Titre (ex: Tournoi...)" value={newEvent.title} onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })} required className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" />
                <input type="date" value={newEvent.date} onChange={(e) => setNewEvent({ ...newEvent, date: e.target.value })} required className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" placeholder="Horaires (ex: 14h - 18h)" value={newEvent.time} onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })} className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" />
                <input type="text" placeholder="Lieu" value={newEvent.location} onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })} className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" />
              </div>
              <button type="submit" className="w-full bg-red-600 hover:bg-red-500 text-white font-semibold py-2.5 rounded-xl text-sm shadow-md">Publier l'événement</button>
            </form>
          </div>
        )}
      </main>

      {editingEvent && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-red-500" /> Modifier l'événement
              </h3>
              <button onClick={() => setEditingEvent(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditEvent} className="space-y-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Titre de l'événement</label>
                <input 
                  type="text" 
                  value={editingEvent.title} 
                  onChange={(e) => setEditingEvent({ ...editingEvent, title: e.target.value })} 
                  required 
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" 
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Date</label>
                  <input 
                    type="date" 
                    value={editingEvent.date} 
                    onChange={(e) => setEditingEvent({ ...editingEvent, date: e.target.value })} 
                    required 
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" 
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Horaires</label>
                  <input 
                    type="text" 
                    placeholder="ex: 18:30 - 20:30"
                    value={editingEvent.time} 
                    onChange={(e) => setEditingEvent({ ...editingEvent, time: e.target.value })} 
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" 
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Lieu</label>
                <input 
                  type="text" 
                  value={editingEvent.location} 
                  onChange={(e) => setEditingEvent({ ...editingEvent, location: e.target.value })} 
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" 
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setEditingEvent(null)} className="flex-1 bg-slate-700 text-slate-200 py-2.5 rounded-xl text-sm font-semibold">Annuler</button>
                <button type="submit" className="flex-1 bg-red-600 hover:bg-red-500 text-white py-2.5 rounded-xl text-sm font-semibold">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedEventForModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center"><h3 className="text-lg font-bold text-white">Indiquer ma participation</h3><button onClick={() => setSelectedEventForModal(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button></div>
            <form onSubmit={handleSaveRegistration} className="space-y-4">
              <select value={selectedJudokaForReg} onChange={(e) => { setSelectedJudokaForReg(e.target.value); if (e.target.value !== 'AUTRE') setCustomJudokaName(e.target.value); }} required className="notranslate w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-500">
                <option value="">-- Choisir dans l'effectif --</option>
                {roster.map(m => <option key={m.id} value={m.name}>{m.name} (Ceinture {m.belt})</option>)}
                <option value="AUTRE">+ Saisir un autre nom</option>
              </select>
              {(selectedJudokaForReg === 'AUTRE' || !selectedJudokaForReg) && (
                <input 
                  type="text" 
                  placeholder="Nom et Prénom" 
                  value={customJudokaName} 
                  onChange={(e) => { setCustomJudokaName(e.target.value); setSelectedJudokaForReg('AUTRE'); }} 
                  autoCorrect="off" 
                  autoCapitalize="words" 
                  spellCheck="false" 
                  autoComplete="off"
                  required 
                  className="notranslate w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-500" 
                />
              )}
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setRegStatus('present')} className={`py-2.5 rounded-xl text-sm font-semibold transition border ${regStatus === 'present' ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>Présent(e)</button>
                <button type="button" onClick={() => setRegStatus('absent')} className={`py-2.5 rounded-xl text-sm font-semibold transition border ${regStatus === 'absent' ? 'bg-red-600 border-red-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>Absent(e)</button>
              </div>
              {regStatus === 'present' && (
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAutonomousOnly}
                    className={`p-3 rounded-xl text-left text-xs font-medium border ${regTransport === 'autonomous' ? 'bg-emerald-600/20 border-emerald-500 text-white ring-1 ring-emerald-400' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
                  >
                    🟢 Déplacement autonome (va directement sur place)
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectProposePlace}
                    className={`p-3 rounded-xl text-left text-xs font-medium border ${regOffersSeats ? 'bg-sky-600/20 border-sky-500 text-white ring-1 ring-sky-400' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
                  >
                    🚙 Propose place (sélectionne automatiquement Autonome)
                  </button>
                  {regOffersSeats && (
                    <div className="flex items-center justify-between bg-slate-900 border border-sky-500/40 rounded-xl px-3 py-2">
                      <span className="text-xs text-sky-300 font-medium flex items-center gap-1.5"><Car className="w-4 h-4" /> Nombre de places passagers disponibles :</span>
                      <select
                        value={regSeats}
                        onChange={(e) => setRegSeats(Number(e.target.value))}
                        className="bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-1 text-xs font-bold text-white focus:outline-none focus:border-sky-400"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                          <option key={n} value={n}>{n} place{n > 1 ? 's' : ''}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleSelectTransportNeeded}
                    className={`p-3 rounded-xl text-left text-xs font-medium border ${regTransport === 'needed' ? 'bg-amber-600/20 border-amber-500 text-white ring-1 ring-amber-400' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
                  >
                    🚗 Demande de transport (cherche une place)
                  </button>
                </div>
              )}
              <input type="text" placeholder="Commentaire (ex: Départ parking dojo à 17h45)" value={regComment} onChange={(e) => setRegComment(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500" />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setSelectedEventForModal(null)} className="flex-1 bg-slate-700 text-slate-200 py-2.5 rounded-xl text-sm font-semibold">Annuler</button>
                <button type="submit" className="flex-1 bg-red-600 text-white py-2.5 rounded-xl text-sm font-semibold">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPinModal && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#111215] border border-zinc-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-5 text-center relative">
            <button 
              type="button" 
              onClick={() => setShowPinModal(false)} 
              className="absolute top-4 right-4 text-zinc-500 hover:text-white p-1 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 pt-1">
              <h3 className="text-lg font-bold text-white tracking-wide">OTP Verification Dial</h3>
              <p className="text-xs text-zinc-400">Cliquez sur un chiffre ou tapez au clavier (4 chiffres)</p>
            </div>

            <div className="flex justify-center items-center gap-2.5">
              {[0, 1, 2, 3].map((idx) => {
                const char = enteredCode[idx];
                return (
                  <div
                    key={idx}
                    className={`w-10 h-11 rounded-xl border flex items-center justify-center text-base font-bold transition-all ${
                      dialStatus === 'error'
                        ? 'border-red-500 bg-red-500/15 text-red-400'
                        : dialStatus === 'success'
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                          : char
                            ? 'border-rose-500 bg-rose-500/15 text-white'
                            : 'border-zinc-700 bg-zinc-900/80 text-zinc-500'
                    }`}
                  >
                    {char || '•'}
                  </div>
                );
              })}
              {enteredCode.length > 0 && dialStatus === 'idle' && (
                <button
                  type="button"
                  onClick={resetDial}
                  title="Réinitialiser"
                  className="p-2 text-zinc-400 hover:text-white rounded-xl bg-zinc-800/80 border border-zinc-700 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="relative w-64 h-64 mx-auto flex items-center justify-center select-none">
              <div
                className={`absolute inset-1 rounded-full border-4 transition-all duration-300 ${
                  dialStatus === 'error'
                    ? 'border-red-500 shadow-[0_0_28px_rgba(239,68,68,0.75)]'
                    : dialStatus === 'success'
                      ? 'border-emerald-400 shadow-[0_0_28px_rgba(52,211,153,0.75)]'
                      : 'border-rose-500/85 shadow-[0_0_24px_rgba(244,63,94,0.5)]'
                }`}
              />

              <div className="w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-t-[10px] border-t-rose-500 z-20 self-start mt-1" />

              <div
                style={{ transform: `rotate(${dialRotationDeg}deg)` }}
                className="absolute inset-3 rounded-full bg-[#191a1f] border border-zinc-800 transition-transform duration-300 ease-out"
              >
                {Array.from({ length: 30 }).map((_, tickIdx) => (
                  <div
                    key={tickIdx}
                    style={{ transform: `rotate(${tickIdx * 12}deg)` }}
                    className="absolute inset-0 flex justify-center pt-1.5 pointer-events-none"
                  >
                    <span className="w-[1.5px] h-2 bg-zinc-600/70 rounded-full" />
                  </div>
                ))}

                {DIAL_NUMBERS.map((num, idx) => {
                  const angleDeg = idx * 36;
                  const isCurrent = dialValue === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => submitDigitToDial(num)}
                      style={{
                        transform: `rotate(${angleDeg}deg) translateY(-82px) rotate(${-angleDeg - dialRotationDeg}deg)`
                      }}
                      className={`absolute top-1/2 left-1/2 -ml-4 -mt-4 w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                        isCurrent
                          ? 'text-rose-400 bg-rose-500/15 scale-110'
                          : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>

              <div
                className={`relative z-10 w-20 h-20 rounded-full bg-[#141519] border-2 flex flex-col items-center justify-center shadow-inner transition-colors ${
                  dialStatus === 'error'
                    ? 'border-red-500 text-red-400'
                    : dialStatus === 'success'
                      ? 'border-emerald-400 text-emerald-400'
                      : 'border-rose-500/60 text-rose-400'
                }`}
              >
                <span className="text-3xl font-extrabold leading-none">{dialValue}</span>
                <span className="text-[9px] uppercase tracking-wider text-zinc-500 mt-1">PIN</span>
              </div>
            </div>

            {dialStatus === 'error' ? (
              <p className="text-xs font-semibold text-red-400">Code incorrect — Réessayez</p>
            ) : dialStatus === 'success' ? (
              <p className="text-xs font-semibold text-emerald-400">Accès administrateur déverrouillé</p>
            ) : (
              <p className="text-[11px] text-zinc-500">
                {enteredCode.length}/4 chiffres saisis • Retour arrière : Backspace
              </p>
            )}
          </div>
        </div>
      )}

      <footer className="bg-slate-800 border-t border-slate-700 py-3 text-center text-xs text-slate-400">USPV Judo • Application de gestion des déplacements & CPS</footer>
    </div>
  );
}
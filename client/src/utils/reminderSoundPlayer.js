export const ALARM_TONES = [
  {
    id: 'gentle_piano',
    label: 'Gentle Piano',
    description: 'Warm C-major piano arpeggio',
    file: '/sounds/gentle-piano.wav'
  },
  {
    id: 'soft_bell',
    label: 'Soft Bell',
    description: 'Calm harmonic chime',
    file: '/sounds/soft-bell.wav'
  },
  {
    id: 'nature_sound',
    label: 'Nature Sound',
    description: 'Soft breeze & water droplets',
    file: '/sounds/nature-sound.wav'
  },
  {
    id: 'morning_birds',
    label: 'Morning Birds',
    description: 'Cheerful dawn bird chirps',
    file: '/sounds/morning-birds.wav'
  },
  {
    id: 'digital_alarm',
    label: 'Digital Alarm',
    description: 'Crisp clinical dual-tone alert',
    file: '/sounds/digital-alarm.wav'
  }
];

let activeAudio = null;

export const getToneMeta = (toneId) =>
  ALARM_TONES.find((t) => t.id === toneId) || ALARM_TONES[1]; // default Soft Bell

export const stopAlarm = () => {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
};

export const previewTone = async (toneId, volume = 0.7) => {
  stopAlarm();
  const tone = getToneMeta(toneId);
  const audio = new Audio(tone.file);
  audio.volume = Math.min(1, Math.max(0, Number(volume) ?? 0.7));
  audio.loop = false;
  activeAudio = audio;
  audio.onended = () => {
    if (activeAudio === audio) activeAudio = null;
  };
  try {
    await audio.play();
    return { played: true, autoplayBlocked: false };
  } catch (err) {
    const blocked = err?.name === 'NotAllowedError';
    return { played: false, autoplayBlocked: blocked };
  }
};

export const startAlarmLoop = async (toneId, volume = 0.7) => {
  stopAlarm();
  const tone = getToneMeta(toneId);
  const audio = new Audio(tone.file);
  audio.volume = Math.min(1, Math.max(0, Number(volume) ?? 0.7));
  audio.loop = true;
  activeAudio = audio;
  try {
    await audio.play();
    return { played: true, autoplayBlocked: false };
  } catch (err) {
    const blocked = err?.name === 'NotAllowedError';
    return { played: false, autoplayBlocked: blocked };
  }
};

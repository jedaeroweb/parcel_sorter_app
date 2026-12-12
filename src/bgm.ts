/*
 * 8비트 배경 음악 (웹 parcel_sorter_web/src/bgm.ts 와 같은 곡)
 *
 * 효과음(sound.ts)처럼 파일 없이 Web Audio 로 합성한다.
 *
 * 웹은 음을 조금씩 앞서 예약하지만, 앱은 JS 스레드가 매 프레임 장면을 그리느라
 * 바빠서 그렇게 하면 음악이 늘어진다. 그래서 곡 전체(16마디, 약 29초)를
 * 빠르기별로 미리 만들어 두고, 네이티브 오디오 스레드가 반복 재생하게 한다.
 *
 * 곡을 바꾸려면 SONG 의 화음과 멜로디만 고치면 된다.
 */

import {AudioBuffer, OfflineAudioContext} from "react-native-audio-api";

import type {
  AudioBufferSourceNode,
  BaseAudioContext,
  GainNode,
} from "react-native-audio-api";

import {getContext} from "./sound";

const BPM = 132;
const STEP_SECONDS = 60 / BPM / 4;
const STEPS_PER_BAR = 16;

/* 전체 음량. 효과음(최대 0.18)보다 작게 깐다. */
export const BGM_VOLUME = 0.15;

/* 위급 단계별 빠르기 배율: 평소, 바닥 가득 참, 벨트 정체 */
export const BGM_TEMPOS = [1, 1.2, 1.45];

/* 미리 렌더링할 음질. 8비트 소리라 이 정도면 충분하고 메모리를 절반만 쓴다. */
const RENDER_SAMPLE_RATE = 24000;

/* 동시에 렌더링할 소리 수. 첫 곡만 서두르고, 나머지는 게임을 방해하지 않게 하나씩. */
const FIRST_RENDER_WORKERS = 4;

/* 재생/전환을 예약할 때 두는 여유 (초) */
const START_DELAY = 0.05;

const CHORDS: Record<string, [string, string, string]> = {
  C: ["C", "E", "G"],
  G: ["G", "B", "D"],
  Am: ["A", "C", "E"],
  F: ["F", "A", "C"],
};

/* 한 줄이 한 마디: [화음, 8분음표 8개]. "-" 는 앞 음을 끌고, "." 은 쉰다. */
const SONG: [string, string][] = [
  ["C", "E5 . G5 E5 C5 - D5 E5"],
  ["G", "D5 - B4 D5 G5 - . ."],
  ["Am", "C5 . E5 C5 A4 - C5 E5"],
  ["F", "F5 E5 D5 C5 A4 - . ."],
  ["C", "E5 . G5 E5 C6 - B5 G5"],
  ["G", "D5 - G5 B5 A5 G5 D5 ."],
  ["F", "A5 - F5 A5 G5 F5 E5 D5"],
  ["G", "D5 E5 D5 B4 G4 - . ."],

  ["Am", "A5 - - E5 A5 B5 C6 -"],
  ["F", "A5 - - F5 C5 - F5 A5"],
  ["C", "G5 - - E5 G5 A5 G5 E5"],
  ["G", "D5 - - . G5 - D5 -"],
  ["Am", "C5 D5 E5 - A5 - E5 -"],
  ["F", "F5 E5 F5 - A5 - C6 -"],
  ["G", "B5 - A5 G5 D5 - G5 -"],
  ["G", "B5 A5 G5 D5 B4 D5 G5 ."],
];

const MELODY = SONG.map(([, notes]) => notes.split(" "));

const SONG_STEPS = SONG.length * STEPS_PER_BAR;
const BEATS = SONG_STEPS / 4;

const SEMITONES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/* "A4" → 440 */
function noteFrequency(note: string) {
  const midi = SEMITONES[note[0]] + (Number(note.slice(1)) + 1) * 12;

  return 440 * 2 ** ((midi - 69) / 12);
}

/* 게임기 느낌이 나는 25% 펄스파의 배음 */
const PULSE_REAL = new Float32Array(32);
const PULSE_IMAG = new Float32Array(32);

for (let n = 1; n < PULSE_REAL.length; n++) {
  PULSE_REAL[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
}

/* 소리 하나. key 가 같으면 똑같은 소리라서 한 번만 만들어 돌려쓴다. */
type Part = "melody" | "bass" | "chord" | "drum";

type Sound = {
  key: string;
  /* 같은 파트의 소리끼리는 겹치지 않는다 */
  part: Part;
  duration: number;
  play: (ctx: BaseAudioContext) => void;
};

function tone(
  part: Part,
  wave: "pulse" | "triangle",
  note: string,
  duration: number,
  volume: number
): Sound {
  return {
    key: `${wave} ${note} ${duration} ${volume}`,
    part,
    duration,
    play: (ctx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (wave === "pulse") {
        osc.setPeriodicWave(ctx.createPeriodicWave(PULSE_REAL, PULSE_IMAG));
      } else {
        osc.type = wave;
      }

      osc.frequency.value = noteFrequency(note);
      osc.connect(gain);
      gain.connect(ctx.destination);

      /* 시작과 끝을 짧게 깎아 틱 소리를 막는다 */
      gain.gain.setValueAtTime(0, 0);
      gain.gain.linearRampToValueAtTime(volume, 0.005);
      gain.gain.linearRampToValueAtTime(volume * 0.6, duration - 0.02);
      gain.gain.linearRampToValueAtTime(0, duration);

      osc.start(0);
      osc.stop(duration);
    },
  };
}

function noise(duration: number, cutoff: number, volume: number): Sound {
  return {
    key: `noise ${duration} ${cutoff} ${volume}`,
    part: "drum",
    duration,
    play: (ctx) => {
      const samples = Math.ceil(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, samples, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < samples; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      source.buffer = buffer;
      filter.type = "highpass";
      filter.frequency.value = cutoff;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      gain.gain.setValueAtTime(volume, 0);
      gain.gain.exponentialRampToValueAtTime(0.001, duration);

      source.start(0);
    },
  };
}

const KICK: Sound = {
  key: "kick",
  part: "drum",
  duration: 0.14,
  play: (ctx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(150, 0);
    osc.frequency.exponentialRampToValueAtTime(45, 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);

    gain.gain.setValueAtTime(0.5, 0);
    gain.gain.exponentialRampToValueAtTime(0.001, 0.14);

    osc.start(0);
    osc.stop(0.14);
  },
};

/* 8분음표마다 베이스가 칠 [화음의 몇 번째 음, 옥타브] */
const BASS = [
  [0, 2],
  [0, 2],
  [0, 3],
  [0, 2],
  [2, 2],
  [0, 2],
  [0, 3],
  [2, 2],
] as const;

/* step 번째 16분음표에서 시작하는 소리들 */
function getStepSounds(step: number, stepSeconds: number) {
  const bar = Math.floor(step / STEPS_PER_BAR);
  const inBar = step % STEPS_PER_BAR;
  const chord = CHORDS[SONG[bar][0]];
  const eighth = inBar / 2;
  const sounds: Sound[] = [];

  if (Number.isInteger(eighth)) {
    /* 멜로디 */
    const notes = MELODY[bar];
    const note = notes[eighth];

    if (note !== "-" && note !== ".") {
      let length = 1;

      while (notes[eighth + length] === "-") {
        length++;
      }

      sounds.push(
        tone("melody", "pulse", note, length * 2 * stepSeconds * 0.9, 0.3)
      );
    }

    const [degree, octave] = BASS[eighth];

    sounds.push(
      tone(
        "bass",
        "triangle",
        chord[degree] + octave,
        2 * stepSeconds * 0.8,
        0.5
      )
    );

    /* 엇박 하이햇 */
    if (eighth % 2 === 1) {
      sounds.push(noise(0.04, 7000, 0.12));
    }
  }

  /* 화음: 앞 8마디는 엇박으로만, 뒤 8마디는 촘촘하게 */
  if (bar >= 8 || inBar % 4 === 2) {
    sounds.push(
      tone("chord", "pulse", `${chord[inBar % 3]}4`, stepSeconds * 0.8, 0.1)
    );
  }

  if (inBar % 8 === 0) {
    sounds.push(KICK);
  } else if (inBar % 8 === 4) {
    sounds.push(noise(0.12, 1500, 0.25));
  }

  return sounds;
}

type Level = 0 | 1 | 2;

/* 빠르기별로 미리 만들어 둔 곡 (아직이면 undefined) */
const buffers: (AudioBuffer | undefined)[] = [];
let preparing: Promise<void> | null = null;

async function renderSound(sound: Sound) {
  const ctx = new OfflineAudioContext(
    1,
    Math.ceil(sound.duration * RENDER_SAMPLE_RATE),
    RENDER_SAMPLE_RATE
  );

  sound.play(ctx);

  const rendered = await ctx.startRendering();

  return new Float32Array(rendered.getChannelData(0));
}

/*
 * 곡 전체를 한 번에 렌더링하면 네이티브가 매 순간 모든 음을 훑느라 너무 오래 걸린다.
 * 그래서 서로 다른 소리(40여 개)만 짧게 렌더링해서 파트별 버퍼에 악보대로 복사하고,
 * 파트 4개를 네이티브가 하나로 합친다. JS 가 샘플을 직접 더하면 게임이 버벅인다.
 */
async function renderSong(level: Level) {
  const stepSeconds = STEP_SECONDS / BGM_TEMPOS[level];
  const length = Math.round(SONG_STEPS * stepSeconds * RENDER_SAMPLE_RATE);

  const sounds = new Map<string, {sound: Sound; starts: number[]}>();

  for (let step = 0; step < SONG_STEPS; step++) {
    const start = Math.round(step * stepSeconds * RENDER_SAMPLE_RATE);

    for (const sound of getStepSounds(step, stepSeconds)) {
      const entry = sounds.get(sound.key);

      if (entry) {
        entry.starts.push(start);
      } else {
        sounds.set(sound.key, {sound, starts: [start]});
      }
    }
  }

  const parts = new Map<Part, AudioBuffer>();

  const getPart = (part: Part) => {
    let buffer = parts.get(part);

    if (!buffer) {
      buffer = new AudioBuffer({
        numberOfChannels: 1,
        length,
        sampleRate: RENDER_SAMPLE_RATE,
      });
      parts.set(part, buffer);
    }

    return buffer;
  };

  const queue = [...sounds.values()];

  await Promise.all(
    Array.from({length: level === 0 ? FIRST_RENDER_WORKERS : 1}, async () => {
      for (let entry = queue.shift(); entry; entry = queue.shift()) {
        const samples = await renderSound(entry.sound);
        const buffer = getPart(entry.sound.part);

        for (const start of entry.starts) {
          buffer.copyToChannel(samples, 0, start);
        }

        /* 화면을 그릴 틈을 준다 */
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    })
  );

  const ctx = new OfflineAudioContext(1, length, RENDER_SAMPLE_RATE);

  for (const buffer of parts.values()) {
    const source = ctx.createBufferSource();

    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  }

  return ctx.startRendering();
}

/* 곡을 미리 만들어 둔다. 시작 화면에서 불러 두면 게임을 바로 시작해도 소리가 난다. */
export function prepareBgm() {
  if (!preparing) {
    preparing = (async () => {
      for (const level of [0, 1, 2] as const) {
        if (!buffers[level]) {
          buffers[level] = await renderSong(level);
          sync();
        }
      }
    })().catch((err) => {
      console.warn("bgm failed", err);

      /* 다음에 다시 시도할 수 있게 */
      preparing = null;
    });
  }

  return preparing;
}

/* 지금 울리는(또는 곧 시작할) 소리. from 은 startTime 에 해당하는 박자 위치다. */
type Track = {
  source: AudioBufferSourceNode;
  level: Level;
  startTime: number;
  from: number;
};

let wanted = false;
let urgency: Level = 0;
let out: GainNode | null = null;
let track: Track | null = null;

/* 멈췄을 때 이어서 시작할 박자 (0 ~ BEATS) */
let resumeBeat = 0;

const beatSeconds = (level: Level) => (STEP_SECONDS * 4) / BGM_TEMPOS[level];

function getBeat(time: number) {
  if (!track) {
    return resumeBeat;
  }

  const elapsed = Math.max(0, time - track.startTime);

  return track.from + elapsed / beatSeconds(track.level);
}

function playFrom(level: Level, beat: number, when: number) {
  const buffer = buffers[level];

  if (!buffer || !out) {
    return;
  }

  const from = beat % BEATS;
  const source = getContext().createBufferSource();

  source.buffer = buffer;
  source.loop = true;
  /* 이 라이브러리는 loopEnd 를 정하지 않으면 시작 위치를 무시한다 */
  source.loopEnd = buffer.duration;
  source.connect(out);
  source.start(when, from * beatSeconds(level));

  track = {source, level, startTime: when, from};
}

/* 원하는 상태(재생 여부, 빠르기)에 실제 소리를 맞춘다 */
function sync() {
  if (!wanted) {
    return;
  }

  /* 빠른 곡이 아직 준비되지 않았으면 준비된 곡으로 */
  const level = buffers[urgency] ? urgency : 0;

  if (!buffers[level] || track?.level === level) {
    return;
  }

  try {
    const ctx = getContext();
    const soon = ctx.currentTime + START_DELAY;

    if (!track) {
      out = ctx.createGain();
      out.gain.value = BGM_VOLUME;
      out.connect(ctx.destination);

      playFrom(level, resumeBeat, soon);
      return;
    }

    /* 다음 박자 첫머리에서 바꿔 끼운다 */
    const old = track;
    const earliest = Math.max(soon, old.startTime);
    const beat = Math.ceil(getBeat(earliest) - 1e-6);
    const when = old.startTime + (beat - old.from) * beatSeconds(old.level);

    old.source.stop(when);
    playFrom(level, beat, when);
  } catch (err) {
    console.warn("bgm failed", err);
  }
}

/* 멈췄던 곳부터 이어서 튼다. 소리가 실패해도 게임은 계속된다. */
export function startBgm() {
  wanted = true;
  sync();
  prepareBgm();
}

export function stopBgm() {
  wanted = false;

  if (!track || !out) {
    return;
  }

  const oldOut = out;
  const {source} = track;

  try {
    const now = getContext().currentTime;

    /* 박자 첫머리부터 이어지게 */
    resumeBeat = Math.floor(getBeat(now)) % BEATS;

    /* 뚝 끊기지 않게 짧게 줄인다 */
    oldOut.gain.setTargetAtTime(0, now, 0.02);
    source.stop(now + 0.2);
  } catch (err) {
    console.warn("bgm failed", err);
  }

  track = null;
  out = null;

  setTimeout(() => oldOut.disconnect(), 300);
}

/* 위급 단계(BGM_TEMPOS 의 순서)에 맞춰 빠르기를 바꾼다. 매 프레임 불러도 된다. */
export function setBgmUrgency(level: Level) {
  if (level === urgency) {
    return;
  }

  urgency = level;
  sync();
}

/* 다음 재생을 곡 처음부터, 평소 빠르기로 시작한다 */
export function rewindBgm() {
  resumeBeat = 0;
  urgency = 0;
}

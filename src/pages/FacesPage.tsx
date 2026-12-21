import { useEffect, useState } from 'react';
import { db } from '../lib/db';
import {
  ALL8,
  emotionFromFilename,
  getFaceSource,
  loadPhotoBank,
  PHOTO_ALIASES,
  setFaceSource,
  type FaceSource,
  type Photo,
} from '../games/emotion/faces';
import { FaceSvg } from '../games/emotion/FaceSvg';
import { go } from '../lib/router';

export function FacesPage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [source, setSource] = useState<FaceSource>(getFaceSource());
  const [msg, setMsg] = useState('');

  useEffect(() => {
    void loadPhotoBank().then(setPhotos);
  }, []);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    let added = 0;
    const skipped: string[] = [];
    for (const f of Array.from(files)) {
      const emotion = emotionFromFilename(f.name);
      if (!emotion || !f.type.startsWith('image/')) {
        skipped.push(f.name);
        continue;
      }
      try {
        await db.faces.add({ emotion, name: f.name, blob: f, addedAt: Date.now() });
        added++;
      } catch {
        setMsg('This browser is not letting the app store photos (private mode?).');
        return;
      }
    }
    setPhotos(await loadPhotoBank());
    setMsg(
      `Added ${added} photo${added === 1 ? '' : 's'}.` +
        (skipped.length ? ` Skipped ${skipped.length} with no emotion at the start of the file name: ${skipped.slice(0, 5).join(', ')}${skipped.length > 5 ? '…' : ''}` : ''),
    );
  };

  const counts = Object.fromEntries(ALL8.map((e) => [e, photos.filter((p) => p.emotion === e).length]));

  return (
    <div className="page prose">
      <button className="link" onClick={() => go('drill/faces')}>
        ← Face Match
      </button>
      <h1>Face photos</h1>
      <p className="lede">
        Face Match draws its faces, which makes it easier than the real game. For real practice, import labelled photos of
        facial expressions. They stay in this browser on this device and are never uploaded anywhere.
      </p>
      <div className="note">
        Most labelled expression datasets are released for research or personal use only, not for redistribution. Check
        the licence, keep the photos out of any public repository, and keep them out of videos. Photos of friends who
        agree are the safe fallback.
      </div>

      <section className="card">
        <h2>Import</h2>
        <p>
          Start each file name with the emotion, e.g. <code>fear_012.jpg</code> or <code>happy-anna.png</code>. Accepted:{' '}
          {ALL8.map((e) => PHOTO_ALIASES[e].join('/')).join(', ')}.
        </p>
        <input type="file" accept="image/*" multiple onChange={(e) => void onFiles(e.target.files)} />
        {msg && <p className="flash">{msg}</p>}
      </section>

      <section className="card">
        <h2>Your photos ({photos.length})</h2>
        <table className="matrix">
          <tbody>
            <tr>
              {ALL8.map((e) => (
                <th key={e}>{e}</th>
              ))}
            </tr>
            <tr>
              {ALL8.map((e) => (
                <td key={e}>{counts[e]}</td>
              ))}
            </tr>
          </tbody>
        </table>
        <div className="row gap wrap" style={{ marginTop: 14 }}>
          <label className="row gap-s">
            Face Match uses
            <select
              value={source}
              onChange={(e) => {
                const v = e.target.value as FaceSource;
                setSource(v);
                setFaceSource(v);
              }}
            >
              <option value="drawn">drawn faces</option>
              <option value="mixed" disabled={!photos.length}>
                half photos, half drawn
              </option>
              <option value="photos" disabled={!photos.length}>
                photos only
              </option>
            </select>
          </label>
          <button
            className="btn btn-ghost"
            disabled={!photos.length}
            onClick={async () => {
              if (!confirm(`Delete all ${photos.length} imported photos from this browser?`)) return;
              await db.faces.clear();
              setPhotos(await loadPhotoBank());
              setSource('drawn');
              setFaceSource('drawn');
            }}
          >
            Delete all photos
          </button>
        </div>
      </section>

      <section className="card">
        <h2>The drawn faces</h2>
        <p className="muted small">Full intensity. Later levels show weaker versions of these.</p>
        <div className="row gap wrap">
          {ALL8.map((e, i) => (
            <figure key={e} style={{ margin: 0, textAlign: 'center' }}>
              <FaceSvg emotion={e} intensity={1} look={{ skin: i % 6, hair: i % 5, hairStyle: i % 4, width: 1, eye: i % 4 }} size={170} />
              <figcaption className="small">{e}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}

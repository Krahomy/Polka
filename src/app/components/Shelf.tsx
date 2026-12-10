import React, { useState, useRef, useEffect, useReducer } from 'react';
import { motion } from 'motion/react';
import { Settings, Share } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router';
import { loadShadowOpacity, loadShelfImage, loadDefaultShelfImage, STORAGE_KEY_SETTINGS } from './bookData';
import type { Book } from './bookData';
import { useBooksContext } from '../context/BooksContext';
import { useAuth, isOwner } from '../context/AuthContext';
import { buildSpineSVG, spineWidth, spineFinish, titleToRgb, applyColorSettings } from '../../lib/spineGenerator';
import { extractColor, applyNoise, rgbToHex, hexToRgb } from '../../lib/colorExtractor';
import type { RGB } from '../../lib/colorExtractor';
import { fetchShelf, saveDecor, saveShelf, newShareToken } from '../../lib/supabaseShelf';
import { NicknameDialog } from './NicknameDialog';
import { Garland, GARLAND_ENABLED } from './Garland';
import { currentYear, finishedInYear } from '../../lib/bookYears';

const SPINE_COLOR_CACHE_KEY = 'spine-color-cache';

// Thinnest allowed spine (px)
const SHELF_MIN_SPINE_WIDTH = 18;

// Spines are a bit wider than page count alone gives
const SPINE_WIDTH_SCALE = 1.15;

// Stored tilts are -4..4 degrees; scale them down so books lean less (max ≈ 2.6°)
const TILT_SCALE = 0.65;

// Tallest allowed spine (px)
const MAX_SPINE_HEIGHT = 220;

// Shortest spine (px); a wide min..max range makes heights vary more
const MIN_SPINE_HEIGHT = 150;

// Finger travel (px) up or down after which a touch counts as page scrolling, not a tap
const PAGE_SCROLL_THRESHOLD = 8;

// Room below the board, inside the scroll area, for the shelf's shadow (px)
const SHELF_SHADOW_ROOM = 64;


// Decor object on the shelf.
// defaultHeight: 150px plus two «+» steps (×1.1 each)
const DEFAULT_DECOR = { id: 'pot2', defaultHeight: 182, minHeight: 60, gapLeft: 14 };
const DECOR_HEIGHT_KEY = 'shelf-decor-height';
const DECOR_CHOICE_KEY = 'shelf-decor-id';

// Decor catalog. aspect = image width / height.
// baseSink: share of the image height taken by the rounded bottom; it is hidden behind the board edge.
// baseWidth / baseCenter: width and centre of the base as shares of the image width (for the contact shadow).
const DECOR_ITEMS = [
  { id: 'pot1', label: 'Белые петунии', src: '/decor/pot1.webp', aspect: 470 / 480, baseSink: 0.035, baseWidth: 0.36, baseCenter: 0.53 },
  { id: 'pot2', label: 'Лаванда', src: '/decor/pot2.webp', aspect: 371 / 470, baseSink: 0.03, baseWidth: 0.36, baseCenter: 0.49 },
  { id: 'figure1', label: 'Тоторо', src: '/decor/figure1.webp', aspect: 258 / 332, baseSink: 0.01, baseWidth: 0.45, baseCenter: 0.42 },
];

type DecorSettings = { id: string; height: number };

// Decor height is limited by the tallest allowed spine
function clampDecorHeight(h: number): number {
  return Math.min(Math.max(h, DEFAULT_DECOR.minHeight), MAX_SPINE_HEIGHT);
}

// Unknown or missing values fall back to the default decor
function normalizeDecor(id?: string | null, height?: number | null): DecorSettings {
  return {
    id: id && DECOR_ITEMS.some((d) => d.id === id) ? id : DEFAULT_DECOR.id,
    height: height && height > 0 ? clampDecorHeight(height) : DEFAULT_DECOR.defaultHeight,
  };
}

function loadLocalDecor(): DecorSettings {
  try {
    return normalizeDecor(localStorage.getItem(DECOR_CHOICE_KEY), Number(localStorage.getItem(DECOR_HEIGHT_KEY)));
  } catch {
    return normalizeDecor();
  }
}

function storeLocalDecor(decor: DecorSettings) {
  try {
    localStorage.setItem(DECOR_CHOICE_KEY, decor.id);
    localStorage.setItem(DECOR_HEIGHT_KEY, String(decor.height));
  } catch { /* ignore */ }
}

type ShareInfo = { token: string | null; displayName: string | null };

// Decor, share link and nickname live in the database, so a shared shelf shows them too.
// localStorage gives the decor instantly on start; the first run moves this device's decor to the database.
function useShelfSettings(userId: string | null) {
  const [decor, setDecor] = useState<DecorSettings>(() => loadLocalDecor());
  const [share, setShare] = useState<ShareInfo>({ token: null, displayName: null });
  const decorChangedRef = useRef(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchShelf(userId)
      .then((shelf) => {
        if (cancelled) return;
        setShare((prev) => ({
          token: prev.token ?? shelf?.share_token ?? null,
          displayName: prev.displayName ?? shelf?.display_name ?? null,
        }));
        if (decorChangedRef.current) return;
        if (shelf?.decor_id && shelf.decor_height) {
          const saved = normalizeDecor(shelf.decor_id, shelf.decor_height);
          setDecor(saved);
          storeLocalDecor(saved);
        } else {
          const local = loadLocalDecor();
          return saveDecor(userId, local.id, local.height);
        }
      })
      .catch(console.error);
    return () => { cancelled = true; };
  }, [userId]);

  const changeDecor = (next: DecorSettings) => {
    decorChangedRef.current = true;
    setDecor(next);
    storeLocalDecor(next);
    if (userId) saveDecor(userId, next.id, next.height).catch(console.error);
  };

  return { decor, changeDecor, share, setShare };
}

// Only a title goes with the link: "Copy" in the share sheet then copies the bare link
const SHARE_TITLE = 'Моя книжная полка';

// Opens the phone's share sheet, or copies the link where there is none.
// Must run right inside a tap: Safari refuses to share after an await.
function openShareSheet(url: string) {
  if (navigator.share) {
    navigator.share({ title: SHARE_TITLE, url }).catch((e: Error) => {
      // Closing the share sheet is not an error
      if (e.name === 'AbortError') return;
      console.error(e);
      toast.error('Не удалось поделиться полкой');
    });
  } else {
    navigator.clipboard.writeText(url)
      .then(() => toast.success('Ссылка скопирована'))
      .catch((e) => { console.error(e); toast.error('Не удалось скопировать ссылку'); });
  }
}

function loadColorCache(): Map<number, [number, number, number]> {
  try {
    const raw = localStorage.getItem(SPINE_COLOR_CACHE_KEY);
    if (raw) {
      const obj = JSON.parse(raw) as Record<string, [number, number, number]>;
      return new Map(Object.entries(obj).map(([k, v]) => [Number(k), v]));
    }
  } catch { /* ignore */ }
  return new Map();
}

function persistColor(bookId: number, rgb: [number, number, number]) {
  try {
    const raw = localStorage.getItem(SPINE_COLOR_CACHE_KEY);
    const obj = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    obj[bookId] = rgb;
    localStorage.setItem(SPINE_COLOR_CACHE_KEY, JSON.stringify(obj));
  } catch { /* ignore */ }
}

// Drop the colour taken from an old cover, so the new cover's colour is taken next time
export function forgetSpineColor(bookId: number) {
  try {
    const raw = localStorage.getItem(SPINE_COLOR_CACHE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw) as Record<string, unknown>;
    delete obj[bookId];
    localStorage.setItem(SPINE_COLOR_CACHE_KEY, JSON.stringify(obj));
  } catch { /* ignore */ }
}

interface ShelfProps {
  // Archive shelf of a past year: these books only, no settings button and no decor
  books?: Book[];
}

// Spine colours waiting to be saved to the database; shared by all shelves on the page
const savingColorIds = new Set<number>();
let colorSaveQueue: Promise<void> = Promise.resolve();

// The signed-in user's shelf: their books, their decor and the owner's settings button
export function Shelf({ books: archiveBooks }: ShelfProps = {}) {
  const navigate = useNavigate();
  const { books: allBooks, updateBook } = useBooksContext();
  const { user } = useAuth();
  const isArchive = archiveBooks !== undefined;
  // The main shelf holds this year's books only; it starts empty on January 1
  const books = archiveBooks ?? finishedInYear(allBooks, currentYear());
  const { decor, changeDecor, share, setShare } = useShelfSettings(isArchive ? null : user?.id ?? null);
  const [askingNickname, setAskingNickname] = useState(false);

  // Save each spine colour once, one request at a time, so a shared shelf gets the same colours
  const saveSpineColor = (bookId: number, rgb: RGB) => {
    if (savingColorIds.has(bookId)) return;
    savingColorIds.add(bookId);
    colorSaveQueue = colorSaveQueue
      .then(() => updateBook(bookId, { spineRgb: rgbToHex(rgb) }))
      .catch(console.error)
      .finally(() => { savingColorIds.delete(bookId); });
  };

  // The first share asks for a nickname; the link token is made here, so the share sheet
  // opens at once and the database is updated after it
  const shareShelf = (displayName: string | null = share.displayName) => {
    if (!user) return;
    if (!displayName) { setAskingNickname(true); return; }
    const token = share.token ?? newShareToken();
    openShareSheet(`${window.location.origin}/s/${token}`);
    if (token === share.token && displayName === share.displayName) return;
    setShare({ token, displayName });
    saveShelf(user.id, { share_token: token, display_name: displayName }).catch((e) => {
      console.error(e);
      toast.error('Не удалось сохранить ссылку, попробуйте ещё раз');
      setShare(share);
    });
  };

  return (
    <>
      <ShelfView
        books={books}
        archive={isArchive}
        decor={decor}
        onDecorChange={changeDecor}
        onShare={isArchive ? undefined : () => shareShelf()}
        onOpenConfig={!isArchive && isOwner(user) ? () => navigate('/config') : undefined}
        onColorResolved={saveSpineColor}
      />
      {askingNickname && (
        <NicknameDialog
          submitLabel="Поделиться"
          onClose={() => setAskingNickname(false)}
          onSubmit={(name) => { setAskingNickname(false); shareShelf(name); }}
        />
      )}
    </>
  );
}

interface ShelfViewProps {
  books: Book[];
  // Past year's shelf: less room on top, no decor
  archive?: boolean;
  decor?: { id?: string | null; height?: number | null };
  // Without it the decor can't be tapped, resized or swapped
  onDecorChange?: (decor: DecorSettings) => void;
  // Without it there is no share button
  onShare?: () => void;
  // Without it there is no settings button
  onOpenConfig?: () => void;
  // Called once per book whose spine colour came from this device, not from the database
  onColorResolved?: (bookId: number, rgb: RGB) => void;
  // Tap on a spine (not a swipe)
  onBookClick?: (book: Book) => void;
}

// Draws a shelf from the given data only, so a shared shelf looks the same as the owner's
export function ShelfView({
  books,
  archive: isArchive = false,
  decor: decorSettings,
  onDecorChange,
  onShare,
  onOpenConfig,
  onColorResolved,
  onBookClick,
}: ShelfViewProps) {
  const [shadowOpacity, setShadowOpacity] = useState<number>(() => loadShadowOpacity());
  const [customShelfImage, setCustomShelfImage] = useState<string | null>(() => loadShelfImage());
  const [defaultShelfImage, setDefaultShelfImage] = useState<string | null>(() => loadDefaultShelfImage());
  const [touchedBookId, setTouchedBookId] = useState<number | null>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const [decorSelected, setDecorSelected] = useState(false);

  // Colours this device took from covers (no title fallbacks in here)
  const colorCacheRef = useRef<Map<number, RGB>>(loadColorCache());
  const requestedColorsRef = useRef<Set<number>>(new Set());
  const [, forceUpdate] = useReducer((x: number) => x + 1, 0);

  const isScrollingRef = useRef(false);
  const lastScrollLeftRef = useRef(0);
  const scrollCooldownRef = useRef(false);
  const isTouchDeviceRef = useRef(false);
  // Where the current touch started; a mostly vertical move means the page is being scrolled
  const touchStartPointRef = useRef<{ x: number; y: number } | null>(null);
  const isPageScrollRef = useRef(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const initAudioContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    }
  };

  const playClickSound = () => {
    initAudioContext();
    if (!audioContextRef.current) return;

    const ctx = audioContextRef.current;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.frequency.value = 800;
    oscillator.type = 'sine';

    const now = ctx.currentTime;
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.08, now + 0.005);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.03);
    gainNode.gain.linearRampToValueAtTime(0.001, now + 0.05);

    oscillator.start(now);
    oscillator.stop(now + 0.05);
  };

  const handleTouchStart = (bookId: number) => {
    isTouchDeviceRef.current = true;
    if (isScrollingRef.current || scrollCooldownRef.current) return;

    setTouchedBookId(bookId);
    playClickSound();
  };

  const handleShelfTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartPointRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    isPageScrollRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isPageScrollRef.current) return;
    if (isScrollingRef.current || scrollCooldownRef.current) return;

    if (e.touches.length === 0) return;

    const touch = e.touches[0];

    // Swipe up/down: the page scrolls, so lower the book and ignore the rest of this touch
    const start = touchStartPointRef.current;
    if (start) {
      const dx = Math.abs(touch.clientX - start.x);
      const dy = Math.abs(touch.clientY - start.y);
      if (dy > PAGE_SCROLL_THRESHOLD && dy > dx) {
        isPageScrollRef.current = true;
        setTouchedBookId(null);
        return;
      }
    }

    const element = document.elementFromPoint(touch.clientX, touch.clientY);

    if (element) {
      const bookElement = element.closest('[data-book-id]') as HTMLElement;

      if (bookElement) {
        const bookIdStr = bookElement.getAttribute('data-book-id');
        if (bookIdStr) {
          const bookId = Number(bookIdStr);
          if (bookId !== touchedBookId) {
            setTouchedBookId(bookId);
            playClickSound();
          }
        }
      } else {
        if (touchedBookId !== null) {
          setTouchedBookId(null);
        }
      }
    }
  };

  const handleTouchEnd = () => {
    touchStartPointRef.current = null;
    isPageScrollRef.current = false;
    if (!isScrollingRef.current && !scrollCooldownRef.current) {
      setTouchedBookId(null);
    }
  };

  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;

    const handleScroll = () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }

      if (!isScrollingRef.current) {
        isScrollingRef.current = true;
        scrollCooldownRef.current = true;
        setIsScrolling(true);
        setTouchedBookId(null);
      }

      lastScrollLeftRef.current = scrollContainer.scrollLeft;

      const pollScrollStop = () => {
        const prevPos = lastScrollLeftRef.current;

        scrollTimeoutRef.current = setTimeout(() => {
          const currentPos = scrollContainer.scrollLeft;
          if (currentPos === prevPos) {
            isScrollingRef.current = false;
            setIsScrolling(false);
            setTouchedBookId(null);
            setTimeout(() => {
              scrollCooldownRef.current = false;
            }, 150);
          } else {
            lastScrollLeftRef.current = currentPos;
            pollScrollStop();
          }
        }, 100);
      };

      pollScrollStop();
    };

    const handleContainerTouchStart = () => {
      if (isScrollingRef.current || scrollCooldownRef.current) {
        setTouchedBookId(null);
      }
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    scrollContainer.addEventListener('touchstart', handleContainerTouchStart, { passive: true });

    return () => {
      scrollContainer.removeEventListener('scroll', handleScroll);
      scrollContainer.removeEventListener('touchstart', handleContainerTouchStart);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = scrollContainerRef.current.scrollWidth;
    }
  }, [books.length]);

  useEffect(() => {
    const handleSettingsUpdated = () => {
      try {
        const savedSettings = localStorage.getItem(STORAGE_KEY_SETTINGS);
        if (savedSettings) {
          const settings = JSON.parse(savedSettings);
          if (settings.shadowOpacity !== undefined) {
            setShadowOpacity(settings.shadowOpacity);
          }
          if (settings.customShelfImage !== undefined) {
            setCustomShelfImage(settings.customShelfImage);
          }
          if (settings.defaultShelfImage !== undefined) {
            setDefaultShelfImage(settings.defaultShelfImage);
          }
        }
      } catch (e) {
        console.error("Failed to reload settings", e);
      }
    };

    window.addEventListener('books-updated', handleSettingsUpdated);
    return () => window.removeEventListener('books-updated', handleSettingsUpdated);
  }, []);

  // Stored heights are h-46..h-56 (184..224px). Map them onto MIN..MAX
  // and add a small per-book offset so neighbouring books differ more
  const getBookHeightPixels = (heightClass: string, bookId = 0) => {
    const px = parseInt(heightClass.replace('h-', '')) * 4;
    const t = (Math.min(Math.max(px, 184), 224) - 184) / (224 - 184);
    const jitter = (((bookId * 2654435761) >>> 0) % 9) - 4; // -4..4 px, stable per book
    const h = MIN_SPINE_HEIGHT + t * (MAX_SPINE_HEIGHT - MIN_SPINE_HEIGHT) + jitter;
    return Math.round(Math.min(Math.max(h, MIN_SPINE_HEIGHT), MAX_SPINE_HEIGHT));
  };

  const finishedBooks = books;

  // Spines without a saved colour: take it from this device's cache or from the cover.
  // A book without a cover (or whose cover fails to load) keeps the title colour, which isn't saved.
  useEffect(() => {
    finishedBooks.forEach(book => {
      if (book.spineRgb || requestedColorsRef.current.has(book.id)) return;
      requestedColorsRef.current.add(book.id);
      const cached = colorCacheRef.current.get(book.id);
      if (cached) { onColorResolved?.(book.id, cached); return; }
      if (!book.coverImage) return;
      extractColor(book.coverImage).then(rgb => {
        if (!rgb) return;
        colorCacheRef.current.set(book.id, rgb);
        persistColor(book.id, rgb);
        forceUpdate();
        onColorResolved?.(book.id, rgb);
      });
    });
  }, [finishedBooks, onColorResolved]);

  const totalBooksWidth = finishedBooks.reduce((acc, book) => {
    const widthPx = spineWidth(book.pages, SHELF_MIN_SPINE_WIDTH, SPINE_WIDTH_SCALE);
    const heightPx = getBookHeightPixels(book.height, book.id);
    const tilt = (book.tilt || 0) * TILT_SCALE;
    const offset = Math.abs(Math.sin((tilt * Math.PI) / 180) * heightPx);
    return acc + widthPx + offset + 2;
  }, 0);

  // Decor object at the end of the shelf; never taller than the tallest spine
  const decorState = normalizeDecor(decorSettings?.id, decorSettings?.height);
  const decorH = decorState.height;
  const decor = DECOR_ITEMS.find((d) => d.id === decorState.id) ?? DECOR_ITEMS[0];
  const decorW = isArchive ? 0 : Math.round(decorH * decor.aspect);
  const chooseDecor = (id: string) => onDecorChange?.({ id, height: decorH });
  const resizeDecor = (factor: number) =>
    onDecorChange?.({ id: decor.id, height: clampDecorHeight(Math.round(decorH * factor)) });

  const bufferSpace = 100;
  const shelfWidth = totalBooksWidth + (isArchive ? 0 : DEFAULT_DECOR.gapLeft + decorW) + bufferSpace;

  // Effective tilts: adjacent books must not lean the same way.
  // When conflict detected, choose between 0 and opposite direction deterministically by book.id.
  const effectiveTilts: number[] = [];
  for (let i = 0; i < finishedBooks.length; i++) {
    const raw = (finishedBooks[i].tilt || 0) * TILT_SCALE;
    let effective = raw;
    if (i > 0) {
      const prev = effectiveTilts[i - 1];
      if ((prev > 0 && raw > 0) || (prev < 0 && raw < 0)) {
        // Conflict: use book.id hash to pick between 0 (straight) or opposite
        const h = (finishedBooks[i].id * 1234567891) >>> 0;
        effective = (h & 1) === 0 ? 0 : -raw;
      }
    }
    effectiveTilts.push(effective);
  }

  return (
    <div className={`relative w-full shadow-sm bg-[#f8f8f8] ${isArchive ? 'pt-4' : 'pt-12'}`}>

      {/* Share and configuration buttons */}
      {(onShare || onOpenConfig) && (
        <div className="absolute top-2 right-2 z-50 flex gap-2">
          {onShare && (
            <button
              onClick={onShare}
              className="p-2 rounded-full shadow-sm transition-all border border-gray-200 bg-white/80 text-gray-600 hover:bg-blue-600 hover:text-white"
              title="Поделиться полкой"
              aria-label="Поделиться полкой"
            >
              <Share className="w-4 h-4" />
            </button>
          )}
          {onOpenConfig && (
            <button
              onClick={onOpenConfig}
              className="p-2 rounded-full shadow-sm transition-all border border-gray-200 bg-white/80 text-gray-600 hover:bg-blue-600 hover:text-white"
              title="Open Technical Configuration"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Books Container */}
      <div
        ref={scrollContainerRef}
        onClick={() => setDecorSelected(false)}
        className="overflow-x-auto [&::-webkit-scrollbar]:hidden z-20 relative min-h-[285px]"
        onTouchStart={handleShelfTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{
          // Scrollbar hidden; the shelf is scrolled by swiping
          scrollbarWidth: 'none',
          // Vertical swipes anywhere on the shelf scroll the page
          touchAction: 'pan-x pan-y',
          overflowY: 'hidden',
          // The scroll area also holds the shadow below the board; pull following content back up
          marginBottom: -SHELF_SHADOW_ROOM,
        }}
      >
        {/* Books and board scroll together, so books don't slide over the shelf */}
        <div
          className="relative"
          style={{
            width: `${shelfWidth}px`,
            minWidth: '100%',
            paddingBottom: SHELF_SHADOW_ROOM,
            touchAction: 'pan-x pan-y',
          }}
        >
        <div
          className="flex items-end justify-start space-x-[2px] perspective-[1000px] min-h-[285px] pl-4"
          style={{ touchAction: 'pan-x pan-y' }}
        >
          {finishedBooks.map((book, index) => {
            const isFirstBook = index === 0;
            const isLastBook = index === finishedBooks.length - 1;
            const rawTilt = effectiveTilts[index];
            const tilt = isFirstBook ? 0 : isLastBook && rawTilt > 0 ? 0 : rawTilt;

            const heightPx = getBookHeightPixels(book.height, book.id);
            const widthPx  = spineWidth(book.pages, SHELF_MIN_SPINE_WIDTH, SPINE_WIDTH_SCALE);
            const offset = Math.abs(Math.sin((tilt * Math.PI) / 180) * heightPx);
            const marginLeft = tilt < 0 ? offset : 0;
            const marginRight = tilt > 0 ? offset : 0;
            const absTilt = Math.abs(tilt);
            const baseShadowBlur = 6 + absTilt * 2;
            const baseShadowSpread = 1 + absTilt * 0.5;
            const baseShadowOpacity = Math.min(shadowOpacity * 0.6 + absTilt * 0.04, 0.7);
            const gapShadowBlur = absTilt > 0 ? 10 + absTilt * 3 : 0;
            const gapShadowOpacity = absTilt > 0 ? Math.min(shadowOpacity * 0.5 + absTilt * 0.05, 0.6) : 0;
            const gapOffsetX = tilt > 0 ? -absTilt * 0.8 : absTilt * 0.8;

            const isTouched = touchedBookId === book.id;
            const shouldAnimate = !isScrolling && isTouched;

            const rawRgb = (book.spineRgb && hexToRgb(book.spineRgb)) || colorCacheRef.current.get(book.id) || titleToRgb(book.title);
            const rgb    = applyColorSettings(...rawRgb);
            const finish = spineFinish(book.id);
            const svgStr = buildSpineSVG(book, rgb, heightPx, SHELF_MIN_SPINE_WIDTH, SPINE_WIDTH_SCALE, finish);

            return (
              <motion.div
                key={book.id}
                data-book-id={book.id}
                // After a tap iOS also fires mouseenter on clickable spines; the touch already played the sound
                onMouseEnter={() => { if (!isScrolling && !isTouchDeviceRef.current) playClickSound(); }}
                onTouchStart={() => handleTouchStart(book.id)}
                onClick={onBookClick ? () => onBookClick(book) : undefined}
                className="relative rounded-[2px] group cursor-pointer overflow-hidden"
                style={{
                  width: widthPx,
                  height: heightPx,
                  marginLeft: marginLeft,
                  marginRight: marginRight,
                  // Lean on the bottom corner on the side of the tilt, so the other corner lifts instead of sinking into the board
                  transformOrigin: tilt > 0 ? 'bottom right' : tilt < 0 ? 'bottom left' : 'bottom center',
                  pointerEvents: isScrolling ? 'none' : 'auto',
                  touchAction: 'pan-x pan-y',
                  flexShrink: 0,
                  backgroundColor: `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`,
                }}
                initial={{ rotate: `${tilt}deg` }}
                whileHover={!isScrolling && !isTouchDeviceRef.current ? {
                  zIndex: 50,
                  y: -15,
                  rotate: "0deg",
                  boxShadow: `0px 20px 30px -5px rgba(0,0,0,${Math.min(shadowOpacity + 0.2, 0.8)})`,
                  transition: { type: "spring", stiffness: 300, damping: 20 }
                } : undefined}
                animate={shouldAnimate ? {
                  zIndex: 50,
                  y: -15,
                  rotate: "0deg",
                  boxShadow: `0px 20px 30px -5px rgba(0,0,0,${Math.min(shadowOpacity + 0.2, 0.8)})`,
                } : {
                  rotate: `${tilt}deg`,
                  scale: 1,
                  zIndex: 1,
                  y: 0,
                  boxShadow: [
                    `${tilt > 0 ? -5 : 5}px 0px 15px -3px rgba(0,0,0,${shadowOpacity})`,
                    `0px ${baseShadowBlur * 0.5}px ${baseShadowBlur}px -${baseShadowSpread}px rgba(0,0,0,${baseShadowOpacity})`,
                    absTilt > 0 ? `${gapOffsetX}px ${gapShadowBlur * 0.4}px ${gapShadowBlur}px -2px rgba(0,0,0,${gapShadowOpacity})` : '',
                  ].filter(Boolean).join(', ')
                }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              >
                {/* Generated SVG spine */}
                <div
                  dangerouslySetInnerHTML={{ __html: svgStr }}
                  style={{ width: '100%', height: '100%', display: 'block' }}
                />

                {/* Paper noise canvas overlay (glossy spines are smooth, so they skip it) */}
                {!finish.gloss && <canvas
                  ref={(canvas) => {
                    if (!canvas) return;
                    canvas.width  = widthPx;
                    canvas.height = heightPx;
                    const ctx = canvas.getContext('2d');
                    if (ctx) applyNoise(ctx, widthPx, heightPx);
                  }}
                  style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}
                />}

                {/* Base contact shadow on the shelf */}
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 pointer-events-none z-[-1]"
                  style={{
                    width: `${widthPx + 8 + absTilt * 2}px`,
                    height: `${4 + absTilt * 1.5}px`,
                    background: `radial-gradient(ellipse at center, rgba(0,0,0,${baseShadowOpacity * 0.8}) 0%, rgba(0,0,0,0) 70%)`,
                    transform: `translateY(${2 + absTilt * 0.5}px)`,
                    filter: `blur(${2 + absTilt}px)`,
                  }}
                />
              </motion.div>
            );
          })}

          {/* Decor object (template: potted plant / figurine), stands after the last book */}
          {!isArchive && <div
            data-decor
            className={`relative z-[25] flex-shrink-0 ${onDecorChange ? 'cursor-pointer' : ''}`}
            style={{ marginLeft: DEFAULT_DECOR.gapLeft, width: decorW, height: decorH, touchAction: 'pan-x pan-y' }}
            onClick={onDecorChange ? (e) => { e.stopPropagation(); setDecorSelected((v) => !v); } : undefined}
          >
            {/* Rounded bottom sinks below the board's top line and is clipped there */}
            <div className="absolute inset-0 overflow-hidden">
              <img
                src={decor.src}
                alt=""
                draggable={false}
                className="block w-full h-full object-contain object-bottom select-none"
                style={{ transform: `translateY(${Math.round(decorH * decor.baseSink)}px)` }}
              />
            </div>
            {/* Contact shadow under the base only */}
            <div
              className="absolute bottom-0 pointer-events-none z-[-1]"
              style={{
                left: `${decor.baseCenter * 100}%`,
                width: decorW * decor.baseWidth * 1.15,
                height: 6,
                background: `radial-gradient(ellipse at center, rgba(0,0,0,${Math.min(shadowOpacity * 0.7, 0.55)}) 0%, rgba(0,0,0,0) 70%)`,
                transform: 'translate(-50%, 2px)',
                filter: 'blur(2px)',
              }}
            />
            {/* Size and choice controls */}
            {decorSelected && onDecorChange && (
              <div className="absolute left-1/2 -translate-x-1/2 -top-11 flex items-center gap-2 z-50">
                <button
                  type="button"
                  aria-label="Уменьшить предмет"
                  disabled={decorH <= DEFAULT_DECOR.minHeight}
                  onClick={(e) => { e.stopPropagation(); resizeDecor(1 / 1.1); }}
                  className="w-8 h-8 rounded-full bg-white/90 border border-gray-200 shadow text-gray-700 text-lg leading-none disabled:opacity-40"
                >
                  −
                </button>
                {DECOR_ITEMS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-label={d.label}
                    aria-pressed={d.id === decor.id}
                    onClick={(e) => { e.stopPropagation(); chooseDecor(d.id); }}
                    className={`w-8 h-8 rounded-full bg-white/90 shadow overflow-hidden flex items-center justify-center border ${
                      d.id === decor.id ? 'border-gray-700 border-2' : 'border-gray-200'
                    }`}
                  >
                    <img src={d.src} alt="" draggable={false} className="h-6 w-6 object-contain select-none" />
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Увеличить предмет"
                  disabled={decorH >= MAX_SPINE_HEIGHT}
                  onClick={(e) => { e.stopPropagation(); resizeDecor(1.1); }}
                  className="w-8 h-8 rounded-full bg-white/90 border border-gray-200 shadow text-gray-700 text-lg leading-none disabled:opacity-40"
                >
                  +
                </button>
              </div>
            )}
          </div>}
        </div>

        {/* Shelf Board */}
        <div className="relative h-6 w-full z-20">
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            backgroundImage: `url(${customShelfImage ?? defaultShelfImage ?? '/shelf-wood-seamless.jpg'})`,
            backgroundSize: 'auto 100%',
            backgroundRepeat: 'repeat-x',
            backgroundPosition: 'left center',
          }}
        >
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-white/30"></div>
          <div
            className="absolute inset-0 border-t"
            style={{
              borderColor: 'rgba(255,255,255,0.15)',
              background: 'linear-gradient(to bottom, rgba(255,255,255,0.05), rgba(0,0,0,0.08))',
            }}
          ></div>
        </div>
        {/* New Year garland: main and shared shelves only, not past years */}
        {GARLAND_ENABLED && !isArchive && <Garland width={shelfWidth} />}
        </div>

        {/* Shadow under the shelf: inside the scroll area, so it moves with the board, edge bounce included */}
        <div
          className="absolute left-0 right-0 pointer-events-none"
          style={{
            // Starts 4px under the board; leaves room at the bottom so the blur isn't clipped
            top: `calc(100% - ${SHELF_SHADOW_ROOM + 4}px)`,
            height: SHELF_SHADOW_ROOM - 12,
            // Darkest at the board, then fades out along a curve
            background: 'linear-gradient(to bottom, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.24) 15%, rgba(0,0,0,0.12) 35%, rgba(0,0,0,0.05) 60%, rgba(0,0,0,0.015) 80%, rgba(0,0,0,0) 100%)',
            filter: 'blur(6px)',
          }}
        ></div>
        </div>
      </div>

    </div>
  );
}

/**
 * Types for CLI Pipeline Runner.
 * @module electron/native-pipeline/cli/cli-runner/types
 */

/** Generate a unique command correlation ID. */
export function generateCommandId(): string {
	return `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Options parsed from CLI arguments for a pipeline command invocation. */
export interface CLIRunOptions {
	command: string;
	/** Unique correlation ID for this command execution. */
	commandId?: string;
	text?: string;
	imageUrl?: string;
	outputDir: string;
	/** True when the user explicitly passed --output-dir / -o */
	outputDirExplicit?: boolean;
	config?: string;
	/** Portable Offcut compose project destination. */
	projectDir?: string;
	input?: string;
	/** Video before a local transition cut. */
	inputA?: string;
	/** Video after a local transition cut. */
	inputB?: string;
	/** Still image used behind a transparent person cutout. */
	background?: string;
	/** Offcut portrait filter preset ID. */
	portraitFilter?: string;
	/** Portrait filter intensity from 0 to 100. */
	filterIntensity?: number;
	/** Local portrait smoothing amount from 0 to 100. */
	beauty?: number;
	/** Local video-lab processing strength from 1 to 100. */
	strength?: number;
	/** Local video processing backend: ffmpeg or jianying. */
	backend?: string;
	/** Print available portrait filter presets. */
	listPresets?: boolean;
	duration?: string;
	aspectRatio?: string;
	resolution?: string;
	loop?: boolean;
	saveIntermediates: boolean;
	policy?: string;
	json: boolean;
	verbose: boolean;
	quiet: boolean;
	category?: string;
	layout?: string;
	elementIds?: string[];
	targetDuration?: string;
	script?: string;
	scenes?: string;
	novel?: string;
	title?: string;
	image?: string;
	stream?: boolean;
	configDir?: string;
	stateDir?: string;
	resume?: string;
	sessionName?: string;
	directory?: string;
	dryRun?: boolean;
	/** Shot split: cuts that would leave a shorter shot are set aside. */
	minShot?: number;
	/** Scene detection: describe each scene with the AI model too. */
	aiAnalysis?: boolean;
	recursive?: boolean;
	includeOutput?: boolean;
	source?: string;
	reveal?: boolean;
	portraits?: string;
	views?: string;
	maxCharacters?: number;
	style?: string;
	fontSize?: number;
	entranceAnimation?: string;
	exitAnimation?: string;
	loopAnimation?: string;
	animationSlot?: string;
	effect?: string;
	installedOnly?: boolean;
	supportedOnly?: boolean;
	effectCatalogOnly?: boolean;
	effectAdjustments?: string[];
	effectInputs?: string[];
	srtFile?: string;
	language?: string;
	srt?: boolean;
	outputFormat?: string;
	before?: string;
	after?: string;
	/** Candidate images to check (repeatable --candidate) */
	candidates?: string[];
	/** Directory of candidate images (--dir) */
	dir?: string;
	/** Reusable multi-source media index path (`analyze inspect`, `edit plan`). */
	mediaIndexPath?: string;
	/** Narration audio used for beat timing and timeline views. */
	narration?: string;
	/** Word-timestamp JSON or SRT used for narration alignment. */
	transcript?: string;
	/** Candidate range length used while indexing source media. */
	candidateDuration?: number;
	/** Do not recurse into nested source directories while indexing. */
	noRecursive?: boolean;
	/** Disable per-clip timeline view rendering for `edit plan`. */
	noTimelineViews?: boolean;
	/** Dissolve duration written to the generated Offcut timeline manifest. */
	transitionDuration?: number;
	/** Local Jianying cache root used by read-only transition reference commands. */
	cacheRoot?: string;
	/** Local Jianying project root used to discover plaintext draft evidence. */
	projectRoot?: string;
	databasePaths?: string[];
	draftPaths?: string[];
	/** editor:jianying-import:commit plan token. */
	planToken?: string;
	bundleDigest?: string;
	/** Opaque token returned when an interop writeback requires recovery. */
	recoveryToken?: string;
	/** editor:jianying-import:commit accepted warning fingerprints. */
	acceptedWarningFingerprints?: string[];
	packagePath?: string;
	resourceIds?: string[];
	/** filter-lab pipeline: ordered "resource-id[:intensity]" steps. */
	filterSteps?: string[];
	/** filter-lab: Jianying resource ID to score Offcut presets against. */
	resourceId?: string;
	/** filter-lab coverage: evidence source and optional per-card checklist. */
	referenceKind?: string;
	details?: boolean;
	/** filter-lab: exact versioned LUT identity from filter-lab list. */
	lutId?: string;
	/** filter-lab: how many worst matches to report. */
	worst?: number;
	/** filter-lab: image or video to take scoring colours from; catalog: sample size. */
	sample?: string;
	/** filter-lab catalog: comma-separated stratification fields. */
	stratify?: string;
	/** filter-lab: exact resource version tied to rendered parity evidence. */
	filterVersion?: string;
	referenceFrame?: string;
	candidateFrame?: string;
	referenceMask?: string;
	candidateMask?: string;
	referenceVideo?: string;
	candidateVideo?: string;
	draftEffectIds?: string[];
	catalogEffectIds?: string[];
	metadataMd5?: string;
	formula?: string;
	ffmpegPath?: string;
	/** EDL path used by `edit verify`. */
	edl?: string;
	/** Seconds rendered around each cut during verification. */
	cutWindow?: number;
	target?: string;
	video?: string;
	projectId?: string;
	assetId?: string;
	node?: string;
	kind?: string;
	label?: string;
	params?: string;
	confirm?: boolean;
	requestId?: string;
	/** Cast-wide region (e.g. `east-asian`). Fills empty character ethnicity fields. */
	region?: string;
	// search options
	query?: string;
	/** Private local Sticker Lab reference root. */
	root?: string;
	/** Private local Sticker Lab batch selector. */
	batchId?: string;
	/** Number of matching Sticker Lab entries to skip. */
	offset?: number;
	caseSensitive?: boolean;
	wholeWord?: boolean;
	maxResults?: number;
	// editor options
	mediaId?: string;
	elementId?: string;
	jobId?: string;
	/** `editor transaction rollback|status --transaction-id`. */
	transactionId?: string;
	/** `editor track move --above|--below <trackId>`: place relative to a track. */
	above?: string;
	below?: string;
	trackId?: string;
	fromElementId?: string;
	toElementId?: string;
	trackType?: string;
	index?: number;
	toTrack?: string;
	splitTime?: number;
	/** Seconds from --time; the raw text when it is not a number, so the command can refuse it. */
	seekTime?: number | string;
	startTime?: number;
	endTime?: number;
	/** `editor timeline replace-media --trim-start`: the new in-point, in seconds. */
	trimStart?: number;
	/** `editor timeline replace-media --match-loudness`: keep the clip as loud as before. */
	matchLoudness?: boolean;
	newName?: string;
	/** Project name alias used by editor project create. */
	name?: string;
	/** Open a newly-created or selected project in the editor. */
	open?: boolean;
	/** Wait for the project, media bridge, and timeline bridge to be ready. */
	waitReady?: boolean;
	changes?: string;
	updates?: string;
	elements?: string;
	cuts?: string;
	items?: string;
	preset?: string;
	threshold?: number;
	timestamps?: string;
	/** Return compact health payload for editor:health */
	statusOnly?: boolean;
	/** Include deep, cross-process probes in editor:health */
	deep?: boolean;
	host?: string;
	port?: string;
	token?: string;
	poll?: boolean;
	/** Include full failure trace context for async polling commands */
	debugTrace?: boolean;
	pollInterval?: number;
	level?: string;
	since?: string;
	limit?: number;
	clear?: boolean;
	interactive?: boolean;
	depth?: number;
	ref?: string;
	/** Stable semantic pointer target such as panel.text or export.button. */
	from?: string;
	to?: string;
	fromRef?: string;
	toRef?: string;
	fromX?: number;
	fromY?: number;
	toX?: number;
	toY?: number;
	normalizedX?: number;
	normalizedY?: number;
	fromNormalizedX?: number;
	fromNormalizedY?: number;
	toNormalizedX?: number;
	toNormalizedY?: number;
	toTime?: number;
	toIndex?: number;
	via?: string;
	/** HTML5 drag-and-drop handling for editor:pointer:drag: auto, html5, or mouse. */
	dnd?: string;
	/** How long editor:pointer:drag waits for the page to start an HTML5 drag (ms). */
	dragStartTimeoutMs?: number;
	/** Comma-separated keyboard modifiers held during a pointer action (alt, ctrl, cmd, shift). */
	modifiers?: string;
	/** Mouse button for pointer click and drag: left, middle, or right. */
	button?: string;
	/** Press cycles for editor:pointer:click (1 to 3). */
	clickCount?: number;
	/** editor:keyboard:type: dispatch keyDown/keyUp per character instead of inserting text. */
	keyEvents?: boolean;
	/** Comma-separated local file paths for editor:pointer:drop-files. */
	files?: string;
	/** editor:pointer:drag --to-time: drag the playhead (default) or seek through the API. */
	seekMode?: string;
	/** BrowserWindow id for pointer, keyboard, hit-test, and file-drop commands (default: first window). */
	windowId?: number;
	pointerId?: string;
	holdMs?: number;
	durationMs?: number;
	steps?: number;
	releaseDelayMs?: number;
	keys?: string;
	intervalMs?: number;
	actions?: string;
	plan?: string;
	record?: string;
	eventTrack?: string;
	prerollMs?: number;
	postrollMs?: number;
	speed?: number;
	skipIdle?: boolean;
	waitFor?: string;
	timeoutMs?: number;
	deltaX?: number;
	deltaY?: number;
	foreground?: boolean;
	replace?: boolean;
	/** editor:track:update: lock or unlock the track (a locked track refuses edits). */
	lock?: boolean;
	unlock?: boolean;
	/** editor:track:update: hide or show the track. */
	hide?: boolean;
	unhide?: boolean;
	ripple?: boolean;
	/** Leave the gap a range delete opens (ripple is the default). */
	noRipple?: boolean;
	// editor element color: one flag per basic grade control (temperature is above)
	exposure?: number;
	brightness?: number;
	contrast?: number;
	highlights?: number;
	shadows?: number;
	whites?: number;
	blacks?: number;
	tint?: number;
	saturation?: number;
	vibrance?: number;
	fade?: number;
	vignette?: number;
	sharpness?: number;
	grain?: number;
	/** editor element filter: 0–100 strength (also --filter-intensity). */
	intensity?: number;
	/** editor element color: return every control to its default. */
	reset?: boolean;
	/** editor element color: a .cube (or cube .json) file as the clips' 3D LUT. */
	lutFile?: string;
	/** editor element color: the LUT's name in the colour panel. */
	lutName?: string;
	/** editor element color: LUT strength, 0–100. */
	lutIntensity?: number;
	/** editor element color: remove the clips' 3D LUT. */
	lutClear?: boolean;
	/** editor element filter: keep the clip's current effects and add after them. */
	append?: boolean;
	/** editor captions import: the subtitle file to read. */
	file?: string;
	/** editor captions import: a second-language file whose cues become each caption's second line. */
	secondaryFile?: string;
	crossTrackRipple?: boolean;
	/** editor:editing:delete-range, insert-gap: leave mix automation where it is. */
	keepAutomation?: boolean;
	/** editor:editing:insert-gap: where the empty time starts, in seconds. */
	at?: number;
	/** Round the command's times to the project's frames before sending them. */
	snapFrames?: boolean;
	/** editor:beats:mark: bookmarks to add — none, downbeats or all. */
	bookmarks?: string;
	/** editor:timeline:snap: the clip whose marked beats are the grid. */
	beatsFrom?: string;
	/** editor:timeline:snap: what lands on the beat — start, end or onset. */
	edge?: string;
	/** editor:timeline:snap: which clips end on a whole frame — visual, all or none. */
	frameAlign?: string;
	/** editor:timeline:snap --edge onset: share of the loudest onset an attack must reach. */
	onsetThreshold?: number;
	/** editor:timeline:snap: farthest a clip may move, in seconds. */
	maxDistance?: number;
	/** editor:timeline:snap: only downbeats count. */
	downbeatsOnly?: boolean;
	removeFillers?: boolean;
	removeSilences?: boolean;
	silenceThreshold?: number;
	keepPadding?: number;
	html?: string;
	message?: string;
	stack?: string;
	addToTimeline?: boolean;
	includeFillers?: boolean;
	includeSilences?: boolean;
	includeScenes?: boolean;
	toolName?: string;
	clearLog?: boolean;
	data?: string;
	url?: string;
	filename?: string;
	mode?: string;
	gap?: number;
	temperature?: number;
	exportAfterGenerate?: boolean;
	exportFormat?: string;
	fps?: number;
	width?: number;
	height?: number;
	timeout?: number;
	provider?: string;
	// screen-recording options
	sourceId?: string;
	captureMode?: string;
	recordingQuality?: string;
	discard?: boolean;
	force?: boolean;
	/** Confirm download and installation for `offcut update`. */
	yes?: boolean;
	/** Check the latest Offcut version without installing it. */
	checkOnly?: boolean;
	push?: boolean;
	// `offcut record` standalone options (Phase 1 of dual-mode CLI recording)
	/** Auto-stop recording after N seconds (omit to wait for Ctrl-C) */
	recordDuration?: number;
	/** Cursor wobble intensity 0–2 (export compositor) */
	cursorSway?: number;
	/** Smooth loop return for the cursor path */
	cursorLoop?: boolean;
	/** Motion blur during zoom transitions 0–1 */
	zoomBlur?: number;
	/** Capture microphone audio */
	mic?: boolean;
	/** Capture system audio */
	systemAudio?: boolean;
	/** Fail with ECONNREFUSED instead of auto-launching a headless recorder */
	noAutoLaunch?: boolean;
	// `offcut record-daemon` action flags — mutually-exclusive verbs
	/** Trigger record-daemon stop action */
	stop?: boolean;
	/** Trigger record-daemon start action */
	start?: boolean;
	/** Trigger record-daemon status action (also the default) */
	status?: boolean;
	// ui options
	panel?: string;
	tab?: string;
	// batch generation options
	count?: number;
	/** Prompts for batch generation (alternative to --count with same --text) */
	prompts?: string[];
	/** Include full arrays in project info output */
	full?: boolean;
	/** Use built-in example input (e.g. for novel:parse) */
	example?: boolean;
	/** Output file path for export commands */
	output?: string;
	/** Explicit export engine. */
	engine?: string;
	/** Comma-separated timestamps to extract and inspect after export. */
	verifyFrames?: string;
	/** Track name used by editor:track:create/update. */
	trackName?: string;
	/** Declarative editor timeline manifest (inline JSON, @file, or stdin). */
	manifest?: string;
	/** ComposeSnapshot JSON for compose patch commands (path, @file, or stdin). */
	snapshot?: string;
	/** ComposePatch JSON for compose patch commands (path, @file, or stdin). */
	patch?: string;
	/** ComposeIntent for compose plan: a kind name, inline JSON, or @file. */
	intent?: string;
	focus?: boolean;
	/** Group timeline apply mutations into a rollback-capable transaction. */
	atomic?: boolean;
	/** Read the result back and verify requested state. */
	verify?: boolean;
	/**
	 * editor:state:snapshot: include raw `data:` thumbnail URLs in the
	 * `media` section. Default is `false` because base64 thumbnails can
	 * push the response past HTTP/IPC transport limits and break JSON
	 * parsing.
	 */
	withThumbnails?: boolean;
	/** editor:snapshot: hard cap on payload size before returning `truncated: true`. */
	maxBytes?: number;
	/** editor:snapshot: hard cap on number of elements walked before returning `truncated: true`. */
	maxNodes?: number;
	/** Comma-separated state sections for editor:state:snapshot */
	include?: string;
	/** Skip editor health check (caller guarantees editor is up) */
	skipHealth?: boolean;
	/** Session mode: read commands from stdin, one per line */
	session?: boolean;
	/** Comma-separated sources for batch-import convenience */
	sources?: string;
	/** batch-import: lay the imported media end to end at the end of this track */
	appendToTrack?: string;
	/** project:create: take canvas size and frame rate from this video file */
	matchMedia?: string;
	/** With --json, print only the command's payload instead of the envelope */
	flat?: boolean;
	/** Clip or track colour label (violet, blue, green, yellow, red, rose, orange, mango; none clears) */
	color?: string;
	/** Mixer: level in dB (NaN when the flag was not a number) */
	gainDb?: number;
	/** Mixer: pan from -1 (left) to 1 (right) */
	pan?: number;
	/** Mixer: the bus a track feeds ("master" for none) */
	bus?: string;
	/** Mixer: the bus a command acts on */
	busId?: string;
	/** Mixer: ducking settings as JSON or @file */
	ducking?: string;
	/** Mixer: effects (EQ, compressor, limiter) as JSON or @file */
	effects?: string;
	/** Mixer: turn mute or solo off instead of on */
	off?: boolean;
	/** Mixer: --mute / --no-mute on a bus */
	mute?: boolean;
	/** Mixer: --solo / --no-solo on a bus */
	solo?: boolean;
	/** Mixer: also write one WAV per bus (editor:export:start) */
	stems?: boolean;
	/** Mixer automation: which curve, gainDb or pan */
	param?: string;
	/** Mixer automation: the curve as JSON or @file */
	points?: string;
	/** Mixer renders: return the job id instead of waiting for the result */
	noWait?: boolean;
	/** Skip capability warnings on every request (saves ~1-2s in E2E flows) */
	noCapabilityCheck?: boolean;
	/** Export format (e.g. "mp4", "webm") */
	format?: string;
	/** Set value (e.g. for editor:auth:token --set) */
	set?: string;
	// sticker options
	stickerId?: string;
	x?: number;
	y?: number;
	rotation?: number;
	opacity?: number;
	profile?: string | string[];
	// snapshot action options
	selectValue?: string;
	checked?: boolean;
	sampleRate?: number;
	bitrate?: number;
	seed?: number;
	stability?: number;
	volume?: number;
}

/** Standard result returned by a CLI command handler. */
export interface CLIResult {
	success: boolean;
	/**
	 * Which project the editor window is showing. Set only when the payload
	 * cannot carry it — array results such as editor:media:list.
	 */
	view?: unknown;
	endpoint?: string;
	outputPath?: string;
	outputPaths?: string[];
	error?: string;
	cost?: number;
	duration?: number;
	data?: unknown;
}

/** Callback invoked to report command progress to the UI. */
export type ProgressFn = (progress: {
	stage: string;
	percent: number;
	message: string;
	model?: string;
}) => void;

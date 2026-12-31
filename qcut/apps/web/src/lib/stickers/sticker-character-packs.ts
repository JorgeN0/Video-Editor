import type { CharacterStickerCategoryId } from "./sticker-categories";

export interface CharacterStickerPose {
	id: string;
	name: string;
	localizedName: string;
	tags: readonly string[];
	message?: string;
}

export interface CharacterStickerPalette {
	accent: string;
	body: string;
	inner: string;
	outline: string;
}

export interface CharacterStickerPack {
	id: CharacterStickerCategoryId;
	name: string;
	localizedName: string;
	species: "bear" | "capybara" | "cat" | "dog" | "mouse" | "rabbit";
	palette: CharacterStickerPalette;
	poses: readonly CharacterStickerPose[];
}

const CHARACTER_POSES = [
	{ id: "happy", name: "Happy", localizedName: "开心", tags: ["smile"] },
	{ id: "love", name: "In love", localizedName: "心动", tags: ["heart"] },
	{ id: "wave", name: "Hello", localizedName: "打招呼", tags: ["hello"] },
	{ id: "cheer", name: "Cheer", localizedName: "加油", tags: ["celebrate"] },
	{ id: "sleepy", name: "Sleepy", localizedName: "困困", tags: ["sleep"] },
	{ id: "surprised", name: "Surprised", localizedName: "惊讶", tags: ["wow"] },
	{ id: "angry", name: "Angry", localizedName: "生气", tags: ["mad"] },
	{ id: "cry", name: "Crying", localizedName: "哭哭", tags: ["sad"] },
	{ id: "snack", name: "Snack time", localizedName: "吃点心", tags: ["food"] },
	{ id: "selfie", name: "Selfie", localizedName: "自拍", tags: ["camera"] },
	{
		id: "thumbs-up",
		name: "Thumbs up",
		localizedName: "点赞",
		tags: ["like", "approve"],
		message: "Awesome",
	},
	{
		id: "thank-you",
		name: "Thank you",
		localizedName: "谢谢",
		tags: ["thanks", "grateful"],
		message: "Thank you",
	},
	{
		id: "good-luck",
		name: "Good luck",
		localizedName: "好运",
		tags: ["luck", "wish"],
		message: "Good luck",
	},
	{
		id: "busy",
		name: "Busy",
		localizedName: "忙碌中",
		tags: ["busy", "work"],
		message: "Busy",
	},
	{
		id: "confused",
		name: "Confused",
		localizedName: "疑惑",
		tags: ["question", "thinking"],
		message: "Huh?",
	},
	{
		id: "shy",
		name: "Shy",
		localizedName: "害羞",
		tags: ["blush", "bashful"],
	},
	{
		id: "dance",
		name: "Dance",
		localizedName: "跳舞",
		tags: ["dance", "party"],
		message: "Let's dance",
	},
	{
		id: "music",
		name: "Music",
		localizedName: "听音乐",
		tags: ["music", "headphones"],
	},
	{
		id: "working",
		name: "Working",
		localizedName: "工作中",
		tags: ["laptop", "work"],
		message: "In the zone",
	},
	{
		id: "coffee",
		name: "Coffee break",
		localizedName: "喝一杯",
		tags: ["coffee", "break"],
	},
	{
		id: "gift",
		name: "A gift",
		localizedName: "送你礼物",
		tags: ["gift", "present"],
		message: "For you",
	},
	{
		id: "birthday",
		name: "Birthday",
		localizedName: "生日快乐",
		tags: ["birthday", "cake"],
		message: "Happy birthday",
	},
	{
		id: "rainy",
		name: "Rainy day",
		localizedName: "下雨啦",
		tags: ["rain", "umbrella"],
		message: "Take an umbrella",
	},
	{
		id: "sunny",
		name: "Sunny day",
		localizedName: "晴天",
		tags: ["sun", "weather"],
		message: "Sunny day",
	},
	{
		id: "cool",
		name: "So cool",
		localizedName: "酷",
		tags: ["cool", "sunglasses"],
		message: "So cool",
	},
	{
		id: "okay",
		name: "Okay",
		localizedName: "收到",
		tags: ["okay", "confirm"],
		message: "Got it",
	},
	{
		id: "no",
		name: "No",
		localizedName: "不可以",
		tags: ["no", "stop"],
		message: "No way",
	},
	{
		id: "wait",
		name: "Wait",
		localizedName: "等等我",
		tags: ["wait", "hold"],
		message: "Wait for me",
	},
	{
		id: "hungry",
		name: "Hungry",
		localizedName: "饿了",
		tags: ["hungry", "food"],
		message: "Time to eat",
	},
	{
		id: "rest",
		name: "Take a break",
		localizedName: "休息一下",
		tags: ["rest", "relax"],
		message: "Take a break",
	},
	{
		id: "celebrate",
		name: "Celebrate",
		localizedName: "庆祝一下",
		tags: ["celebrate", "party", "confetti"],
		message: "Let's celebrate",
	},
	{
		id: "idea",
		name: "Great idea",
		localizedName: "有灵感了",
		tags: ["idea", "inspiration", "light bulb"],
		message: "Got an idea",
	},
	{
		id: "brave",
		name: "Be brave",
		localizedName: "勇敢一点",
		tags: ["brave", "courage", "shield"],
		message: "Be brave",
	},
	{
		id: "welcome",
		name: "Welcome",
		localizedName: "欢迎",
		tags: ["welcome", "hello", "wave"],
		message: "Welcome",
	},
	{
		id: "on-my-way",
		name: "On my way",
		localizedName: "马上到",
		tags: ["on my way", "coming", "speed"],
		message: "On my way",
	},
	{
		id: "study",
		name: "Studying",
		localizedName: "学习中",
		tags: ["study", "focus", "book"],
		message: "Study hard",
	},
	{
		id: "shopping",
		name: "Shopping",
		localizedName: "买买买",
		tags: ["shopping", "cart", "bag"],
		message: "Shopping spree",
	},
	{
		id: "money",
		name: "Getting rich",
		localizedName: "发财",
		tags: ["money", "rich", "coin"],
		message: "Get rich",
	},
	{
		id: "game",
		name: "Gaming",
		localizedName: "打游戏",
		tags: ["game", "play", "controller"],
		message: "Squad up",
	},
	{
		id: "workout",
		name: "Working out",
		localizedName: "运动中",
		tags: ["workout", "fitness", "energy"],
		message: "Get moving",
	},
	{
		id: "goodnight",
		name: "Good night",
		localizedName: "晚安",
		tags: ["night", "moon", "sleep"],
		message: "Good night",
	},
	{
		id: "morning",
		name: "Good morning",
		localizedName: "早安",
		tags: ["morning", "sun", "fresh"],
		message: "Good morning",
	},
	{
		id: "secret",
		name: "Secret",
		localizedName: "悄悄话",
		tags: ["secret", "whisper", "quiet"],
		message: "Psst",
	},
	{
		id: "proud",
		name: "Proud",
		localizedName: "骄傲",
		tags: ["proud", "confident"],
		message: "I'm the best",
	},
	{
		id: "panic",
		name: "Panic",
		localizedName: "慌了",
		tags: ["panic", "nervous"],
		message: "Panicking",
	},
	{
		id: "relax",
		name: "Chilling",
		localizedName: "躺平",
		tags: ["relax", "chill", "lazy"],
		message: "Chilling out",
	},
	{
		id: "promise",
		name: "Promise",
		localizedName: "说好了",
		tags: ["promise", "pinky"],
		message: "It's a deal",
	},
	{
		id: "cheers",
		name: "Cheers",
		localizedName: "干杯",
		tags: ["cheers", "drink", "toast"],
		message: "Cheers",
	},
] as const satisfies readonly CharacterStickerPose[];

export const CHARACTER_STICKER_PACKS = [
	{
		id: "pink-rabbit",
		name: "Pink Rabbit",
		localizedName: "粉红兔子",
		species: "rabbit",
		palette: {
			accent: "#ff5f9b",
			body: "#f7a8c8",
			inner: "#ffd8e8",
			outline: "#63384a",
		},
		poses: CHARACTER_POSES,
	},
	{
		id: "milk-tea-mouse",
		name: "Milk Tea Mouse",
		localizedName: "奶茶鼠",
		species: "mouse",
		palette: {
			accent: "#b77846",
			body: "#c99a74",
			inner: "#f3d2b7",
			outline: "#57392d",
		},
		poses: CHARACTER_POSES,
	},
	{
		id: "butter-bear",
		name: "Butter Bear",
		localizedName: "黄油小熊",
		species: "bear",
		palette: {
			accent: "#f2a93b",
			body: "#f4cf68",
			inner: "#ffe8a3",
			outline: "#674a23",
		},
		poses: CHARACTER_POSES,
	},
	{
		id: "line-puppy",
		name: "Line Puppy",
		localizedName: "线条小狗",
		species: "dog",
		palette: {
			accent: "#7a8cff",
			body: "#ffffff",
			inner: "#ffe3ec",
			outline: "#3d4468",
		},
		poses: CHARACTER_POSES,
	},
	{
		id: "capybara",
		name: "Capybara",
		localizedName: "水豚噜噜",
		species: "capybara",
		palette: {
			accent: "#a97b4f",
			body: "#c69a6d",
			inner: "#e8cfae",
			outline: "#4d3524",
		},
		poses: CHARACTER_POSES,
	},
	{
		id: "siamese-cat",
		name: "Siamese Cat",
		localizedName: "暹罗猫",
		species: "cat",
		palette: {
			accent: "#4fb3d9",
			body: "#efe3d2",
			inner: "#fff6ea",
			outline: "#54402f",
		},
		poses: CHARACTER_POSES,
	},
] as const satisfies readonly CharacterStickerPack[];

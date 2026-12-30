"use client";

import {
	Dialog,
	DialogContent,
	DialogTitle,
	DialogDescription,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { ArrowRightIcon } from "lucide-react";
import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";

/** Event that reopens the quick-start dialog from anywhere in the app. */
export const OPEN_QUICK_START_EVENT = "qcut:open-quick-start";

export function openQuickStart() {
	window.dispatchEvent(new CustomEvent(OPEN_QUICK_START_EVENT));
}

export function Onboarding() {
	const [step, setStep] = useState(0);
	const [isOpen, setIsOpen] = useState(false);

	// Disabled: Welcome modal no longer shows automatically
	// useEffect(() => {
	//   const hasSeenOnboarding = localStorage.getItem("hasSeenOnboarding");
	//   if (!hasSeenOnboarding) {
	//     setIsOpen(true);
	//   }
	// }, []);

	// Reopenable quick start: the help menu dispatches this event.
	useEffect(() => {
		const handleOpen = () => {
			setStep(0);
			setIsOpen(true);
		};
		window.addEventListener(OPEN_QUICK_START_EVENT, handleOpen);
		return () => window.removeEventListener(OPEN_QUICK_START_EVENT, handleOpen);
	}, []);

	const handleNext = () => {
		setStep(step + 1);
	};

	const handleClose = () => {
		setIsOpen(false);
		localStorage.setItem("hasSeenOnboarding", "true");
	};

	const getStepTitle = () => {
		switch (step) {
			case 0:
				return "Import your media";
			case 1:
				return "Edit on the timeline";
			case 2:
				return "Export your video";
			default:
				return "Offcut Onboarding";
		}
	};

	const renderStepContent = () => {
		switch (step) {
			case 0:
				return (
					<div className="space-y-5">
						<div className="space-y-3">
							<Title title={getStepTitle()} />
							<Description description="Add video, audio and images from your computer to the media panel." />
						</div>
						<NextButton onClick={handleNext}>Next</NextButton>
					</div>
				);
			case 1:
				return (
					<div className="space-y-5">
						<div className="space-y-3">
							<Title title={getStepTitle()} />
							<Description description="Drag media onto the timeline, then trim, split and arrange your clips." />
						</div>
						<NextButton onClick={handleNext}>Next</NextButton>
					</div>
				);
			case 2:
				return (
					<div className="space-y-5">
						<div className="space-y-3">
							<Title title={getStepTitle()} />
							<Description description="When you are done, press Export to save the finished video to your computer." />
						</div>
						<NextButton onClick={handleClose}>Finish</NextButton>
					</div>
				);
			default:
				return null;
		}
	};

	return (
		<Dialog open={isOpen} onOpenChange={handleClose}>
			<DialogContent className="sm:max-w-[425px] outline-hidden!">
				<DialogTitle>
					<span className="sr-only">{getStepTitle()}</span>
				</DialogTitle>
				<DialogDescription>
					<span className="sr-only">
						Welcome to Offcut video editor. Follow this guide to get started.
					</span>
				</DialogDescription>
				{renderStepContent()}
			</DialogContent>
		</Dialog>
	);
}

function Title({ title }: { title: string }) {
	return <h2 className="text-lg md:text-xl font-bold">{title}</h2>;
}

function Description({ description }: { description: string }) {
	return (
		<div className="text-muted-foreground">
			<ReactMarkdown
				components={{
					p: ({ children }) => <p className="mb-0">{children}</p>,
					a: ({ href, children }) => (
						<a
							href={href}
							target="_blank"
							rel="noopener noreferrer"
							className="text-foreground hover:text-foreground/80 underline"
						>
							{children}
						</a>
					),
				}}
			>
				{description}
			</ReactMarkdown>
		</div>
	);
}

function NextButton({
	children,
	onClick,
}: {
	children: React.ReactNode;
	onClick: () => void;
}) {
	return (
		<Button onClick={onClick} variant="default" className="w-full">
			{children}
			<ArrowRightIcon className="w-4 h-4" />
		</Button>
	);
}

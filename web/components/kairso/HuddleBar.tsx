"use client";

import { useEffect, useRef, useState } from "react";
import { useToast } from "@/lib/toast/ToastProvider";
import { Badge } from "@/components/ui/feedback";
import { Button } from "@/components/ui/Button";
import { IconCopy, IconPlay, IconClose } from "@/components/icons";

export function HuddleBar({ roomName = "Workspace Huddle" }: { roomName?: string }) {
  const toast = useToast();
  const [active, setActive] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => () => stopStream(), []);

  const joinHuddle = async () => {
    setActive(true);
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: camOn });
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      }
      toast.success(`Joined ${roomName}`);
    } catch {
      toast.info("Joined huddle (audio-only / no local media device)");
    }
  };

  const leaveHuddle = () => {
    stopStream();
    setActive(false);
  };

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  if (!active) {
    return (
      <Button size="sm" onClick={joinHuddle}>
        <IconPlay size={12} /> Start Huddle
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2 rounded-md border border-line bg-accent-soft/50 px-2.5 py-1 text-[12.5px]">
      <Badge tone="success">Live Huddle</Badge>
      <span className="font-medium text-ink max-sm:hidden">{roomName}</span>
      {camOn && <video ref={videoRef} autoPlay muted playsInline className="h-6 w-8 rounded object-cover" />}
      <Button size="sm" variant="ghost" onClick={toggleMic}>
        {micOn ? "Mic On" : "Muted"}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setCamOn((c) => !c)}>
        {camOn ? "Cam On" : "Cam Off"}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() =>
          navigator.clipboard
            .writeText(window.location.href)
            .then(() => toast.success("Huddle link copied"))
        }
      >
        <IconCopy size={12} /> Invite
      </Button>
      <Button size="sm" variant="danger" onClick={leaveHuddle}>
        <IconClose size={12} /> Leave
      </Button>
    </div>
  );
}

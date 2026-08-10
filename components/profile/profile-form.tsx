"use client";

import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TagInput } from "@/components/professor/tag-input";
import { getProfile, setProfile } from "@/lib/storage";
import { useStorage } from "@/hooks/use-storage";
import type { Profile } from "@/lib/types";
import { toast } from "sonner";

export function ProfileForm() {
  const profile = useStorage(getProfile);
  const [draft, setDraft] = useState<Partial<Profile>>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pendingDraftRef = useRef<Partial<Profile>>({});
  const latestProfileRef = useRef(profile);

  const form: Profile = { ...profile, ...draft };

  function flushPendingDraft(showToast: boolean) {
    if (Object.keys(pendingDraftRef.current).length === 0) return;
    setProfile({
      ...latestProfileRef.current,
      ...pendingDraftRef.current,
    });
    pendingDraftRef.current = {};
    if (showToast) toast.success("Profile saved", { duration: 1500 });
  }

  useEffect(() => {
    return () => {
      clearTimeout(saveTimer.current);
      if (Object.keys(pendingDraftRef.current).length > 0) {
        setProfile({
          ...latestProfileRef.current,
          ...pendingDraftRef.current,
        });
        pendingDraftRef.current = {};
      }
    };
  }, []);

  useEffect(() => {
    latestProfileRef.current = profile;
  }, [profile]);

  function handleChange(updates: Partial<Profile>) {
    pendingDraftRef.current = { ...pendingDraftRef.current, ...updates };
    setDraft(pendingDraftRef.current);

    // Auto-save with debounce
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      flushPendingDraft(true);
      setDraft({});
    }, 1000);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal Info</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="profile-name">Full Name</Label>
            <Input
              id="profile-name"
              value={form.name}
              onChange={(e) => handleChange({ name: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-email">Email</Label>
            <Input
              id="profile-email"
              value={form.email}
              onChange={(e) => handleChange({ email: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="profile-university">University</Label>
            <Input
              id="profile-university"
              value={form.university}
              onChange={(e) => handleChange({ university: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-degree">Degree</Label>
            <Input
              id="profile-degree"
              value={form.degree}
              onChange={(e) => handleChange({ degree: e.target.value })}
              placeholder="e.g. M.S. Computer Science"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="profile-field">Field of Study</Label>
            <Input
              id="profile-field"
              value={form.field}
              onChange={(e) => handleChange({ field: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-gpa">GPA</Label>
            <Input
              id="profile-gpa"
              value={form.gpa}
              onChange={(e) => handleChange({ gpa: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Research Interests</Label>
          <TagInput
            ariaLabel="Research interests"
            tags={form.researchInterests}
            onChange={(tags) => handleChange({ researchInterests: tags })}
            placeholder="Add research interest..."
          />
        </div>

        <div className="space-y-2">
          <Label>Skills</Label>
          <TagInput
            ariaLabel="Skills"
            tags={form.skills}
            onChange={(tags) => handleChange({ skills: tags })}
            placeholder="Add skill..."
          />
        </div>

        <div className="space-y-2">
          <Label>Publications</Label>
          <TagInput
            ariaLabel="Publications"
            tags={form.publications}
            onChange={(tags) => handleChange({ publications: tags })}
            placeholder="Add publication..."
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="profile-work-experience">Work Experience</Label>
          <Textarea
            id="profile-work-experience"
            value={form.workExperience}
            onChange={(e) => handleChange({ workExperience: e.target.value })}
            rows={3}
            placeholder="Brief summary of relevant work experience..."
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="profile-summary">Professional Summary</Label>
          <Textarea
            id="profile-summary"
            value={form.summary}
            onChange={(e) => handleChange({ summary: e.target.value })}
            rows={3}
            placeholder="2-3 sentences about your background and goals..."
          />
        </div>
      </CardContent>
    </Card>
  );
}

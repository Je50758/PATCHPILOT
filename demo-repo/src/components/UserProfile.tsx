import React, { useEffect, useState } from 'react';
import { ApiClient } from '../api/ApiClient';
import { UserRepository } from '../repositories/UserRepository';

interface UserProfileProps {
  userId: string;
}

export function UserProfile({ userId }: UserProfileProps) {
  const [profile, setProfile] = useState<any>(null);
  const client = new ApiClient();
  const repo = new UserRepository();

  useEffect(() => {
    repo.findById(userId).then(setProfile);
  }, [userId]);

  return (
    <div className="user-profile">
      {profile ? <p>{profile.name}</p> : <p>Loading...</p>}
    </div>
  );
}

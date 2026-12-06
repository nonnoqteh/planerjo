export type DegreeLevel =
  | 'کاردانی'
  | 'کارشناسی'
  | 'کارشناسی ارشد'
  | 'دکتری'
  | 'هیئت علمی / استاد';

export type StudentGender = 'male' | 'female';

export interface StudentUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  studentId?: string;
  university: string;
  major: string;
  degree: DegreeLevel;
  semester: number;
  avatarColor: string;
  gender?: StudentGender;
  bio?: string;
  isGuest?: boolean;
  createdAt: string;
}

export interface SignUpPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  studentId?: string;
  university: string;
  major: string;
  degree: DegreeLevel;
  semester: number;
  avatarColor: string;
  gender?: StudentGender;
}

export interface ProfileUpdatePayload {
  firstName: string;
  lastName: string;
  phone: string;
  studentId?: string;
  university: string;
  major: string;
  degree: DegreeLevel;
  semester: number;
  avatarColor: string;
  gender?: StudentGender;
  bio?: string;
}

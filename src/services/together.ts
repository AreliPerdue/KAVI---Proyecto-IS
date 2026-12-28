/** Fitness Together (spec 14): retos de dos, check-ins y reacciones. Fachada sobre el backend activo. */
import { togetherApi } from '@/services/backend';

export const listChallenges = togetherApi.listChallenges;
export const createChallenge = togetherApi.createChallenge;
export const respondToInvitation = togetherApi.respondToInvitation;
export const setMyChallengeStatus = togetherApi.setMyStatus;
export const setMyChallengeTarget = togetherApi.setMyTarget;
export const endChallenge = togetherApi.endChallenge;
export const cancelChallenge = togetherApi.cancelChallenge;
export const listCheckins = togetherApi.listCheckins;
export const saveCheckins = togetherApi.saveCheckins;
export const deleteCheckin = togetherApi.deleteCheckin;
export const listCheckinReactions = togetherApi.listReactions;
export const setCheckinReaction = togetherApi.setReaction;
export const listNudges = togetherApi.listNudges;
export const sendNudge = togetherApi.sendNudge;
export const listMissionSwaps = togetherApi.listMissionSwaps;
export const swapMission = togetherApi.swapMission;
export const listBingoBoards = togetherApi.listBingoBoards;
export const createBingoBoard = togetherApi.createBingoBoard;
export const deleteBingoBoard = togetherApi.deleteBingoBoard;
export const setBingoSquare = togetherApi.setBingoSquare;
export const markBingoSquare = togetherApi.markBingoSquare;
export const listNotifications = togetherApi.listNotifications;
export const markNotificationsRead = togetherApi.markNotificationsRead;
export const getTogetherSettings = togetherApi.getTogetherSettings;
export const saveTogetherSettings = togetherApi.saveTogetherSettings;

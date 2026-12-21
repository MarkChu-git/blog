export function loadRoomEngine(): Promise<never> {
	return Promise.reject(new Error("room engine is not part of this site"));
}

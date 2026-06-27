import { create } from "zustand";
import type { FormatKey } from "./matchStore";

interface QueueState {
  queueActive: boolean;
  queueFormat: FormatKey | null;
  queueStake: number | null;
  queueStartedAt: number | null;

  estimatedWait: number;
  activePlayers: number;

  currentMatch: any | null;

  startQueue: (format: FormatKey, stake: number) => void;

  stopQueue: () => void;

  setCurrentMatch: (match: any | null) => void;
  handleWebSocketMessage: (message: any) => void;
 
}

export const useQueueStore = create<QueueState>((set) => ({
  queueActive: false,
  queueFormat: null,
  queueStake: null,
  queueStartedAt: null,

  estimatedWait: 12,
  activePlayers: 241,

  currentMatch: null,

  startQueue: (format, stake) =>
    set({
      queueActive: true,
      queueFormat: format,
      queueStake: stake,
      queueStartedAt: Date.now(),
      currentMatch: null,
    }),

  stopQueue: () =>
    set({
      queueActive: false,
      queueFormat: null,
      queueStake: null,
      queueStartedAt: null,
      currentMatch: null,
    }),

  setCurrentMatch: (match) =>
    set({
      currentMatch: match,
    }),

   

    handleWebSocketMessage:(message) => {
      switch (message.type){
        case "MATCH_FOUND":
          set({
            currentMatch:message.data,
            queueActive:false,
          })
          break;

          case "MATCH_ACCEPTED":
            set({
              currentMatch:message.data,
            });
            break

            case "MATCH_CONFIRMED":
              set({
                currentMatch: message.data,
                queueActive:false,
              });
              break;

              case "MATCH_EXPIRED":
                set({
                  currentMatch:message.data,
                  queueActive:false
                });
                break

                case "PLAYER_REQUEUED":
                  set({
                    currentMatch:null,
                    queueActive:true,
                    queueStartedAt: Date.now()
                  });
                  break;
          
          default:
            break;
    }
  }



}));

// Descobrir e o perfil do criador visto pela marca. Só tipos: servem ao servidor e ao ecrã.
import type { PlatformId } from "@/app/components/campaigns/campaign-model";
import type { NicheId } from "./creator-model";

/** Um criador em Descobrir. Tudo vem do que ele fez na Nuvi: nada é estimado. */
export interface DirectoryCreator {
  id: string;
  name: string;
  /** Sem "@". */
  handle: string;
  avatar: string | null;
  province: string;
  niches: NicheId[];
  platforms: PlatformId[];
  /** Soma dos seguidores das redes que ligou (0 = nenhuma ligada). */
  followers: number;
  /** Vídeos aprovados por marcas, em qualquer campanha. */
  approved: number;
  /** Média das notas das marcas (1 a 5), ou null se ainda não tem. */
  rating: number | null;
  ratings: number;
  joinedAt: string;
  /** Campanhas desta marca para as quais já foi convidado (o id é o da marca). */
  invitedTo: string[];
  /** Campanhas desta marca a que já se candidatou: não faz sentido convidar. */
  appliedTo: string[];
}

/** Campanha aberta desta marca, para onde se pode convidar. */
export interface InviteCampaign {
  id: string;
  name: string;
}

export interface CreatorProfileForBrand extends DirectoryCreator {
  social: { platform: string; username: string; followers: number }[];
  /** Vídeos aprovados. `src` só existe nos que foram feitos para esta marca. */
  videos: { id: string; title: string; brand: string; poster: string | null; postUrl: string | null; src: string | null; ours: boolean }[];
  /** O que já fez com esta marca. */
  withUs: { campaign: string; status: "pendente" | "aceite" | "recusado"; at: string }[];
}

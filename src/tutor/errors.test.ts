import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { APIConnectionError, APIConnectionTimeoutError, APIError } from "@anthropic-ai/sdk";
import { friendlyError } from "./errors.ts";

/** Fabrique l'erreur que le SDK lève pour une réponse HTTP donnée. */
function apiError(status: number, message = "boom"): APIError {
  return APIError.generate(status, { type: "error", error: { type: "x", message } }, undefined, new Headers());
}

describe("friendlyError (messages clairs, US-1.2)", () => {
  it("clé invalide : dit de vérifier ANTHROPIC_API_KEY", () => {
    assert.match(friendlyError(apiError(401)), /clé API est refusée.*ANTHROPIC_API_KEY/);
    assert.match(friendlyError(apiError(403)), /clé API est refusée/);
  });

  it("clé absente : dit de la renseigner", () => {
    const missing = new Error("Could not resolve authentication method. Expected one of apiKey, authToken…");
    assert.match(friendlyError(missing), /Aucune clé API trouvée/);
    assert.doesNotMatch(friendlyError(missing, "visitor"), /clé|ANTHROPIC/);
  });

  it("réseau coupé ou délai dépassé : dit de vérifier la connexion", () => {
    assert.match(friendlyError(new APIConnectionError({ message: "Connection error." })), /vérifie ta connexion/);
    assert.match(friendlyError(new APIConnectionTimeoutError()), /vérifie ta connexion/);
  });

  it("crédit épuisé, en 402 comme en 400", () => {
    assert.match(friendlyError(apiError(402)), /crédit API est épuisé/);
    assert.match(friendlyError(apiError(400, "Your credit balance is too low")), /crédit API est épuisé/);
  });

  it("modèle inconnu, trop de demandes, serveur en panne", () => {
    assert.match(friendlyError(apiError(404)), /CLAUDE_MODEL/);
    assert.match(friendlyError(apiError(429)), /attends une minute/);
    assert.match(friendlyError(apiError(529)), /surchargé ou en panne/);
    assert.match(friendlyError(apiError(500)), /surchargé ou en panne/);
  });

  it("toute autre erreur : un message générique, sans détail technique", () => {
    const message = friendlyError(new Error('401 {"type":"error"}'));
    assert.equal(message, "Le tuteur n'a pas pu répondre. Réessaie dans un instant.");
    assert.equal(friendlyError("bizarre"), message);
  });

  it("côté visiteur web : jamais de clé, de .env ni de variable", () => {
    for (const error of [apiError(401), apiError(402), apiError(404), new APIConnectionError({})]) {
      assert.doesNotMatch(friendlyError(error, "visitor"), /\.env|ANTHROPIC|CLAUDE_MODEL|LLM_PROVIDER|clé/);
    }
  });
});

import { invitationUrl } from "./invitation";

describe("invitationUrl", () => {
  it("arma el enlace de la web con el token codificado", () => {
    expect(invitationUrl("a b/c")).toBe("https://mediplanapp.com/invitacion?token=a%20b%2Fc");
  });
});

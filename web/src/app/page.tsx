import { redirect } from "next/navigation";

// La page produit (W1) viendra ici ; en attendant, on va droit au tableau de bord.
export default function Home() {
  redirect("/tests");
}

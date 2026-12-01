import { Flower2, ShieldCheck, ThumbsUp, Wallet } from "lucide-react";
import SupportPanel from "@/components/SupportPanel";
import Kept from "@/components/Kept";
import { PanelLink } from "@/components/chrome/Panel";
import { site } from "@/data/site";
import { support } from "@/data/support";
import { page } from "@/util/base";

/** The id the window's title carries, so the panel is named by it. */
export const supportTitleId = "support-title";

const icons = { thumb: ThumbsUp, flower: Flower2 };

/**
 * What the support window holds: the ways of giving Rhebe named, and a
 * wallet address only once Rhebe has given one in site.ts. Nothing here
 * takes a payment.
 */
export default function SupportWindow() {
  const address = site.supportAddress.trim();
  const network = site.supportNetwork.trim();
  const { ownAddress, network: networkWord, copyAddress, addressCopied, supportHow } = site.ui;

  return (
    <>
      <h2 id={supportTitleId}>{support.title}</h2>
      <p className="panel-lead">{support.lead}</p>

      <ul className="support-ways">
        {support.ways.map((way) => {
          const Icon = icons[way.icon];
          return (
            <li key={way.id} className="support-way">
              <span className="support-icon" aria-hidden="true">
                <Icon />
              </span>
              <div>
                <p className="support-place">{way.place}</p>
                <h3>{way.title}</h3>
                <p>{way.text}</p>
                {way.list ? (
                  <ul className="support-list">
                    {way.list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
                {way.action ? (
                  way.action.panel ? (
                    <PanelLink name={way.action.panel} href={way.action.href} className="quiet-link">
                      {way.action.label}
                    </PanelLink>
                  ) : (
                    <a className="quiet-link" href={page(way.action.href)}>
                      {way.action.label}
                    </a>
                  )
                ) : null}
              </div>
            </li>
          );
        })}
        <li className="support-way">
          <span className="support-icon" aria-hidden="true">
            <Wallet />
          </span>
          <div>
            <p className="support-place">{support.wallet.place}</p>
            <h3>{support.wallet.title}</h3>
            {address !== "" && network !== "" ? (
              <SupportPanel
                address={address}
                network={network}
                note={site.supportNote.trim()}
                words={{ ownAddress, network: networkWord, copyAddress, addressCopied, supportHow }}
              />
            ) : (
              <p>{support.wallet.waiting}</p>
            )}
          </div>
        </li>
      </ul>

      <p className="support-foot">
        <ShieldCheck aria-hidden="true" />
        <span>{support.foot}</span>
      </p>
      <Kept>{support.kept}</Kept>
    </>
  );
}

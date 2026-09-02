import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { renderMessageText } from "./renderChatMessage.jsx";

// Urus's replies come back as plain text carrying markers the client turns
// into buttons. The markers are the contract between cradleaiback's
// botReplies.js and this file, so each one gets a test: a bot reply that
// silently renders as raw text with a URL in it is the failure mode.

function renderText(text) {
  render(<MemoryRouter>{renderMessageText(text)}</MemoryRouter>);
}

describe("renderMessageText", () => {
  test("turns a page-link line into a labelled button", () => {
    renderText(
      "Your photo is on the Update Profile page.\n\n— Go to Update Profile: /profile/update",
    );

    const link = screen.getByRole("link", { name: /Update Profile/ });
    expect(link).toHaveAttribute("href", "/profile/update");
    // The description survives alongside the button.
    expect(
      screen.getByText(/Your photo is on the Update Profile page/),
    ).toBeInTheDocument();
  });

  test("a page link to /list keeps its own label", () => {
    // This line contains "/list", which the filtered-search rule below would
    // otherwise claim and relabel "Open Filtered Listings Page".
    renderText("Everything available is there.\n\n— Go to Listings: /list");

    expect(screen.getByRole("link", { name: /^Listings/ })).toHaveAttribute(
      "href",
      "/list",
    );
    expect(screen.queryByText(/Open Filtered Listings Page/)).toBeNull();
  });

  test("still renders a filtered-search line as the search button", () => {
    renderText("🔍 View all results on the Listings Page: /list?city=Nairobi");

    expect(
      screen.getByRole("link", { name: /Open Filtered Listings Page/ }),
    ).toHaveAttribute("href", "/list?city=Nairobi");
  });

  test("still renders a listing entry with its details link", () => {
    renderText(
      "• Bright 2-bed (ID: c1): 2 bed; Kilimani, Nairobi — View listing: /c1abc",
    );

    expect(
      screen.getByRole("link", { name: /View Property Details/ }),
    ).toHaveAttribute("href", "/c1abc");
  });

  test("leaves ordinary text alone", () => {
    renderText("No listings matched that search.");
    expect(screen.getByText("No listings matched that search.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

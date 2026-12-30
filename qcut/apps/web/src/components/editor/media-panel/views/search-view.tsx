/**
 * SearchView — text search over local transcriptions.
 *
 * @module components/editor/media-panel/views/search-view
 */

import { SearchPanel } from "./search/search-panel";

export function SearchView() {
	return (
		<div className="flex flex-col h-full">
			<div className="flex-1 min-h-0">
				<SearchPanel />
			</div>
		</div>
	);
}

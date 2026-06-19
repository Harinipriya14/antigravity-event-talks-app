/**
 * BigQuery Release Notes Tracker - Client Script
 */

document.addEventListener('DOMContentLoaded', () => {
    // ---------------------------------------------------------
    // APPLICATION STATE
    // ---------------------------------------------------------
    const state = {
        notes: [],
        lastUpdated: null,
        selectedNotes: new Set(),
        filters: {
            search: '',
            type: 'all' // 'all', 'Feature', 'Announcement', 'Issue'
        },
        view: 'grid', // 'grid' or 'timeline'
        theme: 'dark' // 'dark' or 'light'
    };

    // ---------------------------------------------------------
    // DOM ELEMENTS
    // ---------------------------------------------------------
    // Actions & Headers
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const refreshFeedBtn = document.getElementById('refreshFeedBtn');
    const refreshSpinner = document.getElementById('refreshSpinner');
    const lastUpdatedTime = document.getElementById('lastUpdatedTime');
    
    // Stats
    const valTotal = document.getElementById('valTotal');
    const valFeatures = document.getElementById('valFeatures');
    const valAnnouncements = document.getElementById('valAnnouncements');
    const valIssues = document.getElementById('valIssues');
    
    // Search & Filters
    const searchInput = document.getElementById('searchInput');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const filterPills = document.querySelectorAll('.filter-pill');
    const feedHeading = document.getElementById('feedHeading');
    
    // Feed Lists / Views
    const notesFeed = document.getElementById('notesFeed');
    const feedLoader = document.getElementById('feedLoader');
    const errorState = document.getElementById('errorState');
    const errorText = document.getElementById('errorText');
    const emptyState = document.getElementById('emptyState');
    const retryLoadBtn = document.getElementById('retryLoadBtn');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');
    const viewGridBtn = document.getElementById('viewGridBtn');
    const viewTimelineBtn = document.getElementById('viewTimelineBtn');
    
    // Selection Bar
    const selectionControlBar = document.getElementById('selectionControlBar');
    const selectedCountText = document.getElementById('selectedCountText');
    const tweetSelectedBtn = document.getElementById('tweetSelectedBtn');
    const clearSelectionBtn = document.getElementById('clearSelectionBtn');
    
    // Modal
    const tweetModal = document.getElementById('tweetModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const cancelTweetBtn = document.getElementById('cancelTweetBtn');
    const submitTweetBtn = document.getElementById('submitTweetBtn');
    const tweetContentInput = document.getElementById('tweetContentInput');
    const charCount = document.getElementById('charCount');
    const tweetPreviewBody = document.getElementById('tweetPreviewBody');
    const hashtagPills = document.querySelectorAll('.hashtag-pill');
    
    // Toast Container
    const toastContainer = document.getElementById('toastContainer');

    // ---------------------------------------------------------
    // INITIALIZATION & THEME HANDLING
    // ---------------------------------------------------------
    // Load preferred theme
    const savedTheme = localStorage.getItem('bq-tracker-theme');
    if (savedTheme) {
        state.theme = savedTheme;
        if (savedTheme === 'light') {
            document.body.classList.remove('dark-theme');
        } else {
            document.body.classList.add('dark-theme');
        }
    } else {
        // System preference
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        state.theme = prefersDark ? 'dark' : 'light';
        if (state.theme === 'light') {
            document.body.classList.remove('dark-theme');
        } else {
            document.body.classList.add('dark-theme');
        }
    }

    // Toggle Theme Click
    themeToggleBtn.addEventListener('click', () => {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        if (state.theme === 'light') {
            document.body.classList.remove('dark-theme');
            localStorage.setItem('bq-tracker-theme', 'light');
            showToast('Switched to Light Theme', 'info');
        } else {
            document.body.classList.add('dark-theme');
            localStorage.setItem('bq-tracker-theme', 'dark');
            showToast('Switched to Dark Theme', 'info');
        }
    });

    // ---------------------------------------------------------
    // API DATA FETCHING
    // ---------------------------------------------------------
    const fetchNotes = async (forceRefresh = false) => {
        // Show loader
        showLoadingState();
        
        if (forceRefresh) {
            refreshSpinner.classList.add('spinning');
            refreshFeedBtn.disabled = true;
        }

        try {
            const response = await fetch(`/api/notes?refresh=${forceRefresh}`);
            if (!response.ok) {
                throw new Error(`Failed to fetch: ${response.statusText}`);
            }
            
            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error);
            }

            state.notes = data.notes || [];
            state.lastUpdated = data.last_updated;
            
            // Clear selection when data is reloaded
            state.selectedNotes.clear();
            updateSelectionBar();

            // Populate page
            renderStats();
            renderNotes();
            
            if (state.lastUpdated) {
                lastUpdatedTime.textContent = `Last sync: ${state.lastUpdated}`;
            } else {
                lastUpdatedTime.textContent = 'Last sync: Never';
            }
            
            if (forceRefresh) {
                showToast('Feed refreshed successfully', 'success');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            showErrorState(error.message);
        } finally {
            if (forceRefresh) {
                refreshSpinner.classList.remove('spinning');
                refreshFeedBtn.disabled = false;
            }
        }
    };

    // ---------------------------------------------------------
    // RENDER LOGIC
    // ---------------------------------------------------------
    const renderStats = () => {
        const total = state.notes.length;
        const features = state.notes.filter(n => n.type === 'Feature').length;
        const announcements = state.notes.filter(n => n.type === 'Announcement').length;
        
        // Count Issues for the issues stat card
        const issues = state.notes.filter(n => n.type === 'Issue').length;

        valTotal.textContent = total;
        valFeatures.textContent = features;
        valAnnouncements.textContent = announcements;
        valIssues.textContent = issues;
    };

    const renderNotes = () => {
        const filteredNotes = getFilteredNotes();
        
        // Update Feed Title
        let headingText = 'Latest Release Notes';
        if (state.filters.type !== 'all') {
            const typeLabel = state.filters.type === 'Feature' ? 'Features' : 
                               state.filters.type === 'Announcement' ? 'Announcements' : 'Issues';
            headingText = `${typeLabel} Releases`;
        }
        if (state.filters.search.trim()) {
            headingText += ` matching "${state.filters.search}"`;
        }
        feedHeading.textContent = `${headingText} (${filteredNotes.length})`;

        // Handle states
        if (filteredNotes.length === 0) {
            notesFeed.style.display = 'none';
            feedLoader.style.display = 'none';
            errorState.style.display = 'none';
            emptyState.style.display = 'flex';
            return;
        }

        emptyState.style.display = 'none';
        errorState.style.display = 'none';
        feedLoader.style.display = 'none';
        notesFeed.style.display = state.view === 'grid' ? 'grid' : 'block';
        
        notesFeed.innerHTML = '';
        
        filteredNotes.forEach(note => {
            const isSelected = state.selectedNotes.has(note.id);
            const card = document.createElement('article');
            card.className = `note-card ${isSelected ? 'selected' : ''}`;
            card.dataset.id = note.id;
            
            // Map types to lower case for css styling
            let typeClass = 'general';
            const lowerType = note.type.toLowerCase();
            if (['feature', 'announcement', 'issue'].includes(lowerType)) {
                typeClass = lowerType;
            }

            // Highlighting Search Text
            let bodyHTML = note.content;
            if (state.filters.search.trim()) {
                bodyHTML = highlightSearchText(bodyHTML, state.filters.search);
            }

            card.innerHTML = `
                <!-- Selection Checkbox -->
                <div class="select-checkbox-container" title="Select for multi-tweet">
                    <div class="select-checkbox-custom">
                        <i class="fas fa-check"></i>
                    </div>
                </div>

                <div class="note-header">
                    <div class="note-meta">
                        <span class="note-date"><i class="far fa-calendar-alt"></i> ${note.date}</span>
                        <span class="type-badge ${typeClass}">${note.type}</span>
                    </div>
                </div>
                
                <div class="note-body">
                    ${bodyHTML}
                </div>
                
                <div class="note-actions">
                    <button class="btn-icon-only copy-btn" title="Copy to clipboard">
                        <i class="far fa-copy"></i>
                    </button>
                    <a href="${note.link}" target="_blank" rel="noopener" class="btn-icon-only link-btn" title="View official release page">
                        <i class="fas fa-external-link-alt"></i>
                    </a>
                    <button class="btn-twitter btn-sm tweet-single-btn">
                        <i class="fab fa-twitter"></i> Share Update
                    </button>
                </div>
            `;
            
            // -----------------------------------------------------
            // CARD EVENT LISTENERS
            // -----------------------------------------------------
            // Card select click (specifically check click on checkbox or card background body)
            const checkbox = card.querySelector('.select-checkbox-container');
            checkbox.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleNoteSelection(note.id, card);
            });

            // Double click anywhere on card to select
            card.addEventListener('dblclick', () => {
                toggleNoteSelection(note.id, card);
            });

            // Single click action buttons
            const copyBtn = card.querySelector('.copy-btn');
            copyBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                copyToClipboard(note.text, 'Release note copied to clipboard!');
            });

            const linkBtn = card.querySelector('.link-btn');
            linkBtn.addEventListener('click', (e) => {
                e.stopPropagation();
            });

            const tweetSingleBtn = card.querySelector('.tweet-single-btn');
            tweetSingleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                openTweetModal([note]);
            });

            notesFeed.appendChild(card);
        });
    };

    // Helper to highlight searched query
    const highlightSearchText = (htmlText, query) => {
        if (!query.trim()) return htmlText;
        
        try {
            // Escape regex chars
            const escapedQuery = query.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
            const regex = new RegExp(`(${escapedQuery})`, 'gi');
            
            // To prevent matching inside HTML tags (like <a href="...">), we need to parse with DOM
            const parser = new DOMParser();
            const doc = parser.parseFromString(htmlText, 'text/html');
            
            const highlightNode = (node) => {
                if (node.nodeType === Node.TEXT_NODE) {
                    if (node.textContent.match(regex)) {
                        const span = document.createElement('span');
                        span.innerHTML = node.textContent.replace(regex, '<mark style="background: rgba(251, 191, 36, 0.3); color: inherit; padding: 0 2px; border-radius: 2px;">$1</mark>');
                        node.parentNode.replaceChild(span, node);
                    }
                } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'SCRIPT' && node.tagName !== 'STYLE') {
                    // Recurse children
                    const children = Array.from(node.childNodes);
                    children.forEach(highlightNode);
                }
            };
            
            doc.body.childNodes.forEach(highlightNode);
            return doc.body.innerHTML;
        } catch (err) {
            console.error('Highlighting error:', err);
            return htmlText; // Fallback
        }
    };

    // Get notes filtered by search term and type
    const getFilteredNotes = () => {
        return state.notes.filter(note => {
            // Type Filter
            if (state.filters.type !== 'all') {
                if (note.type !== state.filters.type) {
                    return false;
                }
            }

            // Search Filter
            if (state.filters.search.trim()) {
                const searchLower = state.filters.search.toLowerCase();
                const textMatch = note.text.toLowerCase().includes(searchLower);
                const typeMatch = note.type.toLowerCase().includes(searchLower);
                const dateMatch = note.date.toLowerCase().includes(searchLower);
                
                return textMatch || typeMatch || dateMatch;
            }

            return true;
        });
    };

    // Toggle note selection
    const toggleNoteSelection = (noteId, cardElement) => {
        if (state.selectedNotes.has(noteId)) {
            state.selectedNotes.delete(noteId);
            cardElement.classList.remove('selected');
        } else {
            state.selectedNotes.add(noteId);
            cardElement.classList.add('selected');
        }
        updateSelectionBar();
    };

    // Update selection bar state
    const updateSelectionBar = () => {
        const count = state.selectedNotes.size;
        if (count > 0) {
            selectedCountText.textContent = `${count} ${count === 1 ? 'item' : 'items'} selected`;
            selectionControlBar.style.display = 'flex';
        } else {
            selectionControlBar.style.display = 'none';
        }
    };

    // View States
    const showLoadingState = () => {
        notesFeed.style.display = 'none';
        emptyState.style.display = 'none';
        errorState.style.display = 'none';
        feedLoader.style.display = 'flex';
    };

    const showErrorState = (msg) => {
        notesFeed.style.display = 'none';
        emptyState.style.display = 'none';
        feedLoader.style.display = 'none';
        errorText.textContent = msg || 'Could not load release notes from the server.';
        errorState.style.display = 'flex';
    };

    // ---------------------------------------------------------
    // EVENT LISTENERS (CONTROLS)
    // ---------------------------------------------------------
    
    // Refresh Button Click
    refreshFeedBtn.addEventListener('click', () => {
        fetchNotes(true);
    });

    // Retry Button Click
    retryLoadBtn.addEventListener('click', () => {
        fetchNotes();
    });

    // Reset Filters Click
    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        state.filters.search = '';
        state.filters.type = 'all';
        clearSearchBtn.style.display = 'none';
        
        filterPills.forEach(pill => {
            if (pill.dataset.type === 'all') pill.classList.add('active');
            else pill.classList.remove('active');
        });
        
        renderNotes();
    });

    // Debounce search input
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        const value = e.target.value;
        state.filters.search = value;
        
        // Show/hide clear search button
        if (value.trim()) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }

        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            renderNotes();
        }, 300);
    });

    // Clear Search Input
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        state.filters.search = '';
        clearSearchBtn.style.display = 'none';
        renderNotes();
        searchInput.focus();
    });

    // Filter pills click
    filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            // Update active pill
            filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            
            // Set state filter type
            state.filters.type = pill.dataset.type;
            renderNotes();
        });
    });

    // View toggle clicks
    viewGridBtn.addEventListener('click', () => {
        viewTimelineBtn.classList.remove('active');
        viewGridBtn.classList.add('active');
        state.view = 'grid';
        notesFeed.classList.remove('timeline-view');
        notesFeed.classList.add('grid-view');
        renderNotes();
    });

    viewTimelineBtn.addEventListener('click', () => {
        viewGridBtn.classList.remove('active');
        viewTimelineBtn.classList.add('active');
        state.view = 'timeline';
        notesFeed.classList.remove('grid-view');
        notesFeed.classList.add('timeline-view');
        renderNotes();
    });

    // Clear Selection Button
    clearSelectionBtn.addEventListener('click', () => {
        state.selectedNotes.clear();
        document.querySelectorAll('.note-card.selected').forEach(card => {
            card.classList.remove('selected');
        });
        updateSelectionBar();
    });

    // Tweet selection button click
    tweetSelectedBtn.addEventListener('click', () => {
        const selectedList = [];
        state.selectedNotes.forEach(id => {
            const note = state.notes.find(n => n.id === id);
            if (note) selectedList.push(note);
        });
        
        if (selectedList.length > 0) {
            // Sort chronologically/reverse-chronologically depending on state
            // RSS returns reverse chronological, so let's preserve that order
            openTweetModal(selectedList);
        }
    };

    // ---------------------------------------------------------
    // TWEET COMPOSER MODAL LOGIC
    // ---------------------------------------------------------
    const openTweetModal = (notesToTweet) => {
        let defaultText = '';
        
        if (notesToTweet.length === 1) {
            // Single Note
            const note = notesToTweet[0];
            const maxExcerptLength = 150;
            let excerpt = note.text;
            if (excerpt.length > maxExcerptLength) {
                excerpt = excerpt.substring(0, maxExcerptLength) + '...';
            }
            
            defaultText = `BigQuery Update [${note.date}] 🚀\n` +
                          `Type: [${note.type}]\n\n` +
                          `"${excerpt}"\n\n` +
                          `Read details: ${note.link}\n` +
                          `#BigQuery #GoogleCloud`;
        } else {
            // Multi Notes Summary
            defaultText = `BigQuery Updates Summary 🚀\n\n`;
            
            notesToTweet.slice(0, 3).forEach((note, index) => {
                let noteExcerpt = note.text;
                if (noteExcerpt.length > 50) {
                    noteExcerpt = noteExcerpt.substring(0, 47) + '...';
                }
                defaultText += `${index + 1}. [${note.type}] ${noteExcerpt}\n`;
            });
            
            if (notesToTweet.length > 3) {
                defaultText += `And ${notesToTweet.length - 3} more updates...\n`;
            }
            
            defaultText += `\nRead details: ${notesToTweet[0].link}\n` +
                          `#BigQuery #GCP`;
        }

        // Set input value
        tweetContentInput.value = defaultText;
        updateTweetPreview();
        
        // Show modal
        tweetModal.style.display = 'flex';
        tweetContentInput.focus();
        // Position cursor at end of text
        tweetContentInput.setSelectionRange(defaultText.length, defaultText.length);
    };

    const closeTweetModal = () => {
        tweetModal.style.display = 'none';
    };

    // Character limit counter and validation
    const updateTweetPreview = () => {
        const text = tweetContentInput.value;
        const textLength = text.length;
        
        charCount.textContent = textLength;
        
        // Highlight preview text
        // Highlight hashtags in blue
        let previewHtml = text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/(#[a-zA-Z0-9_]+)/g, '<span class="highlight-hashtag">$1</span>')
            .replace(/(https?:\/\/[^\s]+)/g, '<span class="highlight-hashtag">$1</span>');
            
        tweetPreviewBody.innerHTML = previewHtml;

        // Styling the counter based on limits
        const counterWrapper = charCount.parentElement;
        counterWrapper.className = 'character-counter-wrapper';
        submitTweetBtn.disabled = false;
        
        if (textLength > 280) {
            counterWrapper.classList.add('danger');
            submitTweetBtn.disabled = true; // X/Twitter Web Intent can handle longer but Twitter restricts it
        } else if (textLength > 250) {
            counterWrapper.classList.add('warning');
        }
    };

    // Watch textarea input
    tweetContentInput.addEventListener('input', updateTweetPreview);

    // Close buttons
    closeModalBtn.addEventListener('click', closeTweetModal);
    cancelTweetBtn.addEventListener('click', closeTweetModal);
    
    // Click outside modal card to close
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });

    // Hashtag quick selector clicking
    hashtagPills.forEach(pill => {
        pill.addEventListener('click', () => {
            const tag = pill.dataset.tag;
            const input = tweetContentInput;
            const text = input.value;
            
            // Check if tag is already in text
            if (text.includes(tag)) {
                showToast(`Tag ${tag} is already in the tweet!`, 'info');
                return;
            }

            // Append tag to text
            const separator = text.endsWith(' ') || text.length === 0 ? '' : ' ';
            input.value = text + separator + tag;
            updateTweetPreview();
            input.focus();
        });
    });

    // Submit Tweet Button
    submitTweetBtn.addEventListener('click', () => {
        const text = tweetContentInput.value;
        if (text.length > 280) {
            showToast('Tweet exceeds character limit of 280!', 'error');
            return;
        }

        // Open Twitter/X Web Intent
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        
        closeTweetModal();
        showToast('Redirected to Twitter to publish!', 'success');
        
        // Optional: clear selection after sharing
        state.selectedNotes.clear();
        document.querySelectorAll('.note-card.selected').forEach(card => {
            card.classList.remove('selected');
        });
        updateSelectionBar();
    });

    // ---------------------------------------------------------
    // HELPER FUNCTIONS
    // ---------------------------------------------------------
    
    // Copy content to clipboard
    const copyToClipboard = (text, successMsg) => {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(text).then(() => {
                showToast(successMsg, 'success');
            }).catch(err => {
                console.error('Could not copy text: ', err);
                fallbackCopyToClipboard(text, successMsg);
            });
        } else {
            fallbackCopyToClipboard(text, successMsg);
        }
    };

    const fallbackCopyToClipboard = (text, successMsg) => {
        const textArea = document.createElement("textarea");
        textArea.value = text;
        
        // Avoid scrolling to bottom
        textArea.style.top = "0";
        textArea.style.left = "0";
        textArea.style.position = "fixed";

        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        try {
            const successful = document.execCommand('copy');
            if (successful) {
                showToast(successMsg, 'success');
            } else {
                showToast('Failed to copy text', 'error');
            }
        } catch (err) {
            console.error('Fallback: Oops, unable to copy', err);
            showToast('Failed to copy text', 'error');
        }

        document.body.removeChild(textArea);
    };

    // Show custom toast notifications
    const showToast = (message, type = 'success') => {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let iconClass = 'fa-check-circle';
        if (type === 'info') iconClass = 'fa-info-circle';
        if (type === 'error') iconClass = 'fa-exclamation-circle';
        
        toast.innerHTML = `
            <i class="fas ${iconClass}"></i>
            <span>${message}</span>
        `;
        
        toastContainer.appendChild(toast);
        
        // Fade out and remove
        setTimeout(() => {
            toast.style.transition = 'all 0.5s ease';
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(20px)';
            
            setTimeout(() => {
                toast.remove();
            }, 500);
        }, 3000);
    };

    // ---------------------------------------------------------
    // INITIAL LOAD
    // ---------------------------------------------------------
    fetchNotes();
});

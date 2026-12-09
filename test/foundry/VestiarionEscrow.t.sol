// SPDX-License-Identifier: MIT
pragma solidity 0.8.37;

import {VestiarionEscrow} from "../../contracts/VestiarionEscrow.sol";
import {MockUSDC, TestBase} from "./Support.sol";

contract VestiarionEscrowTest is TestBase {
    address internal constant PAYER = address(0xA1);
    address internal constant PAYEE = address(0xB2);
    address internal constant STRANGER = address(0xC3);
    bytes32 internal constant ID = keccak256("milestone-1");
    uint256 internal constant AMOUNT = 2_000_000;
    uint256 internal constant NOW = 1_800_000_000;
    uint64 internal constant REFUND_AFTER = uint64(NOW + 30 days);

    MockUSDC internal usdc;
    VestiarionEscrow internal escrow;

    function setUp() public {
        vm.warp(NOW);
        usdc = new MockUSDC();
        escrow = new VestiarionEscrow(address(usdc), PAYER);
        usdc.mint(PAYER, 10_000_000);
        vm.prank(PAYER);
        usdc.approve(address(escrow), type(uint256).max);
    }

    function _fund() internal {
        vm.prank(PAYER);
        escrow.fund(ID, PAYEE, AMOUNT, REFUND_AFTER);
    }

    function test_fund_locks_amount_for_payee() public {
        _fund();
        eq(usdc.balanceOf(address(escrow)), AMOUNT, "escrow balance");
        eq(usdc.balanceOf(PAYER), 8_000_000, "payer balance");
        (address payee, uint64 refundAfter, VestiarionEscrow.State state, uint256 amount) = escrow.holds(ID);
        check(payee == PAYEE, "payee");
        eq(refundAfter, REFUND_AFTER, "refundAfter");
        check(state == VestiarionEscrow.State.Funded, "state");
        eq(amount, AMOUNT, "amount");
    }

    function test_release_pays_payee_once() public {
        _fund();
        vm.prank(PAYER);
        escrow.release(ID);
        eq(usdc.balanceOf(PAYEE), AMOUNT, "payee balance");
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.NotFunded.selector));
        vm.prank(PAYER);
        escrow.release(ID);
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.NotFunded.selector));
        vm.prank(PAYER);
        escrow.refund(ID);
    }

    function test_refund_only_from_refund_date() public {
        _fund();
        vm.warp(uint256(REFUND_AFTER) - 1);
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.TooEarly.selector));
        vm.prank(PAYER);
        escrow.refund(ID);
        vm.warp(REFUND_AFTER);
        vm.prank(PAYER);
        escrow.refund(ID);
        eq(usdc.balanceOf(PAYER), 10_000_000, "payer refunded");
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.NotFunded.selector));
        vm.prank(PAYER);
        escrow.release(ID);
    }

    function test_only_payer_acts() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.NotPayer.selector));
        vm.prank(STRANGER);
        escrow.fund(ID, PAYEE, AMOUNT, REFUND_AFTER);
        _fund();
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.NotPayer.selector));
        vm.prank(PAYEE);
        escrow.release(ID);
        vm.warp(REFUND_AFTER);
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.NotPayer.selector));
        vm.prank(STRANGER);
        escrow.refund(ID);
    }

    function test_hold_id_used_once() public {
        _fund();
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.HoldExists.selector));
        vm.prank(PAYER);
        escrow.fund(ID, PAYEE, AMOUNT, REFUND_AFTER);
    }

    function test_rejects_empty_hold() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.InvalidHold.selector));
        vm.prank(PAYER);
        escrow.fund(ID, address(0), AMOUNT, REFUND_AFTER);
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.InvalidHold.selector));
        vm.prank(PAYER);
        escrow.fund(ID, PAYEE, 0, REFUND_AFTER);
    }

    /// F-01: a refund date that is not in the future would let the payer take the hold back at once.
    function test_F01_rejects_refund_date_not_in_future() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.InvalidHold.selector));
        vm.prank(PAYER);
        escrow.fund(ID, PAYEE, AMOUNT, uint64(NOW));
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.InvalidHold.selector));
        vm.prank(PAYER);
        escrow.fund(ID, PAYEE, AMOUNT, 0);
        vm.prank(PAYER);
        escrow.fund(ID, PAYEE, AMOUNT, uint64(NOW + 1));
    }

    /// F-02: the escrow itself as payee would strand the hold on release.
    function test_F02_rejects_escrow_as_payee() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.InvalidHold.selector));
        vm.prank(PAYER);
        escrow.fund(ID, address(escrow), AMOUNT, REFUND_AFTER);
    }

    /// F-12: holds are independent; releasing one leaves the others' money in place.
    function test_F12_holds_are_independent() public {
        _fund();
        bytes32 other = keccak256("milestone-2");
        vm.prank(PAYER);
        escrow.fund(other, STRANGER, 1_000_000, REFUND_AFTER);
        vm.prank(PAYER);
        escrow.release(ID);
        eq(usdc.balanceOf(address(escrow)), 1_000_000, "other hold intact");
    }

    // The tests below each fail on a mutant that Olympix's mutation run on 201191e found the suite let live.

    function test_rejects_each_zero_address_at_setup() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.InvalidHold.selector));
        new VestiarionEscrow(address(0), PAYER);
        vm.expectRevert(abi.encodeWithSelector(VestiarionEscrow.InvalidHold.selector));
        new VestiarionEscrow(address(usdc), address(0));
    }

    function test_events() public {
        vm.expectEmit(true, true, true, true, address(escrow));
        emit VestiarionEscrow.Funded(ID, PAYEE, AMOUNT, REFUND_AFTER);
        _fund();
        vm.expectEmit(true, true, true, true, address(escrow));
        emit VestiarionEscrow.Released(ID, PAYEE, AMOUNT);
        vm.prank(PAYER);
        escrow.release(ID);
        bytes32 second = keccak256("milestone-2");
        vm.prank(PAYER);
        escrow.fund(second, PAYEE, AMOUNT, REFUND_AFTER);
        vm.warp(REFUND_AFTER);
        vm.expectEmit(true, true, true, true, address(escrow));
        emit VestiarionEscrow.Refunded(second, PAYER, AMOUNT);
        vm.prank(PAYER);
        escrow.refund(second);
    }
}
